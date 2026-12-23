import SwiftUI

@main struct FaradWatch: App {
    var body: some Scene { WindowGroup { WatchPlanner() } }
}
struct WatchPlanner: View {
    @State private var pickup = ""
    @State private var destination = ""
    @State private var savePrompt = false
    @State private var clearPrompt = false
    @AppStorage("farad_public_plan") private var saved = ""
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Image("FaradMark").resizable().scaledToFit().frame(width: 40, height: 40).accessibilityLabel("Farad")
                Text("Your journey plan").font(.headline)
                Text("Planning only. No real rides, deliveries or navigation.").font(.caption)
                TextField("From a public place", text: $pickup)
                TextField("To a public place", text: $destination)
                Button("Save on this watch") { savePrompt = true }.disabled(pickup.isEmpty || destination.isEmpty)
                if !saved.isEmpty { Text(saved).font(.body); Button("Clear local plan", role: .destructive) { clearPrompt = true } }
                Text("Public places only. Account features remain on the Farad website. No booking or message is sent.").font(.caption)
                Text("support@praetechnologies.online").font(.caption2)
            }.padding()
        }.tint(.teal)
        .confirmationDialog("Anyone using this watch can see the saved plan. Nothing is uploaded.", isPresented: $savePrompt, titleVisibility: .visible) { Button("Save locally") { saved = "From: \(pickup.prefix(160))\nTo: \(destination.prefix(160))\nPlanning only. No booking." } }
        .confirmationDialog("Clear this watch's plan? Other accounts and devices stay unchanged.", isPresented: $clearPrompt, titleVisibility: .visible) { Button("Clear local plan", role: .destructive) { saved = "" } }
    }
}
