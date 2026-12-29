import 'package:flutter/material.dart';

/// Brief, non-blocking branding after the planner can render. Never delay
/// initialization, never request network, and honor OS Reduce Motion.
class FaradLaunchReveal extends StatefulWidget {
  const FaradLaunchReveal({super.key, required this.child});
  final Widget child;
  @override
  State<FaradLaunchReveal> createState() => _FaradLaunchRevealState();
}
class _FaradLaunchRevealState extends State<FaradLaunchReveal> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  bool _started = false, _finished = false;
  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: const Duration(milliseconds: 360));
    _controller.addStatusListener((status) {
      if (status == AnimationStatus.completed && mounted) setState(() => _finished = true);
    });
  }
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _finished = true;
      _controller.stop();
      return;
    }
    if (!_started && !_finished) {
      _started = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && !_finished) _controller.forward();
      });
    }
  }
  @override
  void dispose() { _controller.dispose(); super.dispose(); }
  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: [
      widget.child,
      if (!_finished && !MediaQuery.disableAnimationsOf(context))
        IgnorePointer(child: ExcludeSemantics(child:
          FadeTransition(
            key: const Key('farad-launch-brand'),
            opacity: Tween<double>(begin: 1, end: 0).animate(CurvedAnimation(parent: _controller, curve: Curves.easeOut)),
            child: ColoredBox(color: Theme.of(context).colorScheme.surface,
              child: Center(child: ScaleTransition(
                scale: Tween<double>(begin: .94, end: 1.02).animate(CurvedAnimation(parent: _controller, curve: Curves.easeOut)),
                child: Image.asset('assets/icon/logo.png', width: 92, height: 92,
                  semanticLabel: '', errorBuilder: (_, __, ___) => const Icon(Icons.directions_car, size: 64)),
              )),
            ),
          ),
        )),
    ],
  );
}
