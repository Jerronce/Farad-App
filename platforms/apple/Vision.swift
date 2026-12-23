import SwiftUI
import RealityKit

@main struct FaradVision: App {
    var body: some SwiftUI.Scene {
        WindowGroup { VisionPlanner() }.defaultSize(width: 650, height: 700)
        ImmersiveSpace(id: "FaradSpace") { RealityView { content in
            let marker = ModelEntity(mesh: .generateSphere(radius: 0.25), materials: [SimpleMaterial(color: .cyan, isMetallic: false)])
            marker.position = [0, 1.2, -1.5]
            content.add(marker)
        } }
    }
}
struct VisionPlanner: View {
    @State private var pickup = ""
    @State private var destination = ""
    @State private var immersive = false
    @State private var savePrompt = false
    @AppStorage("farad_public_plan") private var saved = ""
    @Environment(\.openImmersiveSpace) private var openSpace
    @Environment(\.dismissImmersiveSpace) private var closeSpace
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                Image("FaradMark").resizable().scaledToFit().frame(width: 64, height: 64).accessibilityLabel("Farad")
                Text("Start with your journey.").font(.largeTitle)
                Text("Make a local plan in your own space. This app does not arrange rides, deliveries, fares or navigation. No transport operators or service regions are verified.")
                TextField("From a public place", text: $pickup).textFieldStyle(.roundedBorder)
                TextField("To a public place", text: $destination).textFieldStyle(.roundedBorder)
                Button("Save on this device") { savePrompt = true }.disabled(pickup.isEmpty || destination.isEmpty)
                if !saved.isEmpty { Text(saved).textSelection(.enabled); Button("Clear local plan") { saved = "" } }
                Button(immersive ? "Leave the space" : "Open a quiet space") { Task {
                    if immersive { await closeSpace(); immersive = false } else { switch await openSpace(id: "FaradSpace") { case .opened: immersive = true; default: immersive = false } }
                } }
                Text("The space is decorative. It is not a map or a view of a real trip. Use system keyboard or dictation. Saved public-place notes stay on this device and are visible to anyone using it.").font(.callout)
                Link("Farad account and support", destination: URL(string: "https://farad.praetechnologies.online")!)
            }.padding(32)
        }.confirmationDialog("Save public places on this device? Nothing is uploaded and no booking is made.", isPresented: $savePrompt, titleVisibility: .visible) { Button("Save locally") { saved = "From: \(pickup.prefix(160))\nTo: \(destination.prefix(160))\nPlanning only. No booking." } }
    }
}
