import re

from app.models.schemas import TextStatsRequest


_WORD_RE = re.compile(r"[\w'-]+", re.UNICODE)
_SENTENCE_RE = re.compile(r"[^.!?]+[.!?]?", re.UNICODE)


def compute_text_stats(text: str) -> dict:
    """Keyless text-processing service: pure Python, no upstream provider."""
    text = TextStatsRequest(text=text).text
    words = _WORD_RE.findall(text)
    sentences = [s for s in (chunk.strip() for chunk in _SENTENCE_RE.findall(text)) if s]
    paragraphs = [p for p in (chunk.strip() for chunk in text.split("\n\n")) if p]
    characters = len(text)
    word_count = len(words)

    # Flesch Reading Ease (English approximation).
    syllables = sum(_count_syllables(word) for word in words)
    sentence_count = max(1, len(sentences))
    if word_count and sentence_count:
        flesch = 206.835 - 1.015 * (word_count / sentence_count) - 84.6 * (syllables / word_count)
    else:
        flesch = 0.0

    stopword_free = [w for w in words if w.lower() not in _STOPWORDS]
    frequency: dict[str, int] = {}
    for word in stopword_free:
        key = word.lower().strip("'-")
        if key:
            frequency[key] = frequency.get(key, 0) + 1
    top_words = sorted(frequency.items(), key=lambda item: (-item[1], item[0]))[:10]

    return {
        "provider": "prae-local",
        "characters": characters,
        "words": word_count,
        "sentences": len(sentences),
        "paragraphs": len(paragraphs),
        "reading_time_minutes": round(word_count / 200.0, 2) if word_count else 0.0,
        "flesch_reading_ease": round(flesch, 1),
        "top_words": [{"word": word, "count": count} for word, count in top_words],
    }


def _count_syllables(word: str) -> int:
    word = word.lower().strip("'-")
    if not word:
        return 0
    vowel_groups = re.findall(r"[aeiouy]+", word)
    count = len(vowel_groups)
    if word.endswith("e") and count > 1 and not word.endswith(("le", "ee")):
        count -= 1
    return max(1, count)


_STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from",
    "had", "has", "have", "he", "her", "his", "i", "if", "in", "into", "is",
    "it", "its", "me", "my", "not", "of", "on", "or", "our", "she", "so",
    "that", "the", "their", "them", "then", "there", "these", "they", "this",
    "to", "was", "we", "were", "what", "when", "where", "which", "who", "will",
    "with", "you", "your",
}
