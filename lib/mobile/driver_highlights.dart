import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'config.dart';

class DriverHighlightsPage extends StatefulWidget {
  const DriverHighlightsPage({super.key});
  @override
  State<DriverHighlightsPage> createState() => _DriverHighlightsPageState();
}
class _DriverHighlightsPageState extends State<DriverHighlightsPage> {
  late final Future<List<Map<String, dynamic>>> rows = load();
  Future<List<Map<String, dynamic>>> load() async {
    final response = await http.get(Uri.parse('${MobileConfig.apiBase}/drivers/highlights')).timeout(const Duration(seconds: 12));
    if (response.statusCode != 200 || response.bodyBytes.length > 32000) throw Exception('Highlights unavailable');
    final data = jsonDecode(response.body);
    if (data is! Map || data['drivers'] is! List) throw Exception('Highlights unavailable');
    return (data['drivers'] as List).whereType<Map>().map((v) => Map<String, dynamic>.from(v)).where((v) => v['displayName'] is String && v['completedTrips'] is int && v['completedTrips'] > 0).take(10).toList();
  }
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('Drivers making moves')), body: SafeArea(child: FutureBuilder<List<Map<String, dynamic>>>(future: rows, builder: (context, snapshot) {
    if (snapshot.hasError) return const Padding(padding: EdgeInsets.all(24), child: Text('Driver highlights could not load just now. Please try again later.'));
    if (!snapshot.hasData) return const Center(child: CircularProgressIndicator());
    return ListView(padding: const EdgeInsets.all(24), children: [const Text('Drivers choose whether to share their name and picture. Counts are completed trips recorded by Farad. Practice trips never count.'), const SizedBox(height: 20), if (snapshot.data!.isEmpty) const Text('No driver highlights yet. They will appear after approved drivers complete trips and choose to share their profile.'), ...snapshot.data!.map((driver) {
      final image = Uri.tryParse(driver['photoUrl'] as String? ?? ''), showImage = image?.scheme == 'https' && RegExp(r'^(?:lh[0-9]+\.)?googleusercontent\.com$').hasMatch(image!.host);
      return Card(child: ListTile(leading: showImage ? Image.network(image.toString(), width: 52, height: 52, fit: BoxFit.cover, errorBuilder: (_, __, ___) => const Icon(Icons.person_outline)) : const Icon(Icons.person_outline), title: Text(driver['displayName'] as String), subtitle: Text('${driver['completedTrips']} completed trips')));
    })]);
  })));
}
