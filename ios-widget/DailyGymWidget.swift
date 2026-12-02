import WidgetKit
import SwiftUI

struct GymWidgetEntry: TimelineEntry {
    let date: Date
    let dayName: String
    let routineTitle: String
    let isRestDay: Bool
    let isCompleted: Bool
    let isCheatFrozen: Bool
    let topExercises: [ExerciseItem]
    let overallStreakDays: Int
    let availableCheatDays: Int

    struct ExerciseItem: Codable, Hashable {
        let exerciseId: String?
        let name: String
        let target: String
        let isChecked: Bool?
    }
}

struct GymWidgetSnapshotPayload: Codable {
    let date: String
    let dayName: String
    let routineTitle: String
    let isRestDay: Bool
    let isCompleted: Bool
    let isCheatFrozen: Bool
    let topExercises: [GymWidgetEntry.ExerciseItem]
    let overallStreakDays: Int
    let availableCheatDays: Int
}

struct DailyGymProvider: TimelineProvider {
    private let appGroup = "group.com.ironpulse.gym.widget"
    private let storageKey = "@ironpulse/widget_snapshot_v1"

    func placeholder(in context: Context) -> GymWidgetEntry {
        GymWidgetEntry(
            date: Date(),
            dayName: "Monday",
            routineTitle: "Push Day: Chest & Triceps",
            isRestDay: false,
            isCompleted: false,
            isCheatFrozen: false,
            topExercises: [
                .init(exerciseId: "ex_bench_press", name: "Barbell Bench Press", target: "4×6-8", isChecked: true),
                .init(exerciseId: "ex_incline_db", name: "Incline Dumbbell Press", target: "3×8-12", isChecked: false),
                .init(exerciseId: "ex_lateral_raise", name: "Dumbbell Lateral Raise", target: "4×12-15", isChecked: false)
            ],
            overallStreakDays: 12,
            availableCheatDays: 2
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (GymWidgetEntry) -> Void) {
        completion(loadEntry() ?? placeholder(in: context))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<GymWidgetEntry>) -> Void) {
        let entry = loadEntry() ?? placeholder(in: context)
        let nextRefresh = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date()
        completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
    }

    private func loadEntry() -> GymWidgetEntry? {
        guard
            let defaults = UserDefaults(suiteName: appGroup),
            let raw = defaults.string(forKey: storageKey),
            let data = raw.data(using: .utf8),
            let payload = try? JSONDecoder().decode(GymWidgetSnapshotPayload.self, from: data)
        else { return nil }

        return GymWidgetEntry(
            date: Date(),
            dayName: payload.dayName,
            routineTitle: payload.routineTitle,
            isRestDay: payload.isRestDay,
            isCompleted: payload.isCompleted,
            isCheatFrozen: payload.isCheatFrozen,
            topExercises: payload.topExercises,
            overallStreakDays: payload.overallStreakDays,
            availableCheatDays: payload.availableCheatDays
        )
    }
}

struct DailyGymWidgetEntryView: View {
    var entry: DailyGymProvider.Entry

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text("\(entry.dayName.uppercased()) • TODAY")
                    .font(.system(size: 10, weight: .bold))
                    .foregroundColor(Color(red: 0.61, green: 0.64, blue: 0.71))
                Spacer()
                Text(entry.isCompleted ? "DONE ✓" : entry.isCheatFrozen ? "FROZEN ❄" : entry.isRestDay ? "REST" : "LOG →")
                    .font(.system(size: 10, weight: .heavy))
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(entry.isCompleted ? Color.green : Color(red: 0.8, green: 1.0, blue: 0.0))
                    .foregroundColor(.black)
                    .cornerRadius(99)
            }

            Text(entry.routineTitle)
                .font(.system(size: 15, weight: .heavy))
                .foregroundColor(.white)
                .lineLimit(1)

            ForEach(entry.topExercises.prefix(3), id: \.self) { ex in
                let checked = entry.isCompleted || (ex.isChecked ?? false)
                HStack(spacing: 6) {
                    Image(systemName: checked ? "checkmark.square.fill" : "square")
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(checked ? Color(red: 0.8, green: 1.0, blue: 0.0) : Color(red: 0.39, green: 0.42, blue: 0.48))
                    Text(ex.name)
                        .font(.system(size: 11))
                        .foregroundColor(checked ? Color(red: 0.61, green: 0.64, blue: 0.71) : Color(red: 0.96, green: 0.97, blue: 0.98))
                        .lineLimit(1)
                    Spacer()
                    Text(ex.target)
                        .font(.system(size: 11, weight: .bold))
                        .foregroundColor(checked ? Color(red: 0.39, green: 0.42, blue: 0.48) : Color(red: 0.8, green: 1.0, blue: 0.0))
                }
            }

            Spacer()

            HStack {
                Text("🔥 \(entry.overallStreakDays)d Streak")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundColor(Color(red: 1.0, green: 0.42, blue: 0.0))
                Spacer()
                Text("🛡️ \(entry.availableCheatDays) Cheat")
                    .font(.system(size: 11, weight: .bold))
                    .foregroundColor(Color.cyan)
            }
        }
        .padding(14)
        .containerBackground(Color(red: 0.04, green: 0.04, blue: 0.05), for: .widget)
        .widgetURL(URL(string: "gympulse://workout"))
    }
}

@main
struct DailyGymWidget: Widget {
    let kind: String = "DailyGymWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: DailyGymProvider()) { entry in
            DailyGymWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Today's Workout & Streak")
        .description("Day-aware routine preview, streak flame, and cheat day counter.")
        .supportedFamilies([.systemMedium])
    }
}
