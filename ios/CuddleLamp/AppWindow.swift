import UIKit

extension Notification.Name {
    static let keyPressed = Notification.Name("CuddleLampKey")
    static let commandChosen = Notification.Name("CuddleLampCommand")
    static let menuChanged = Notification.Name("CuddleLampMenu")
    static let fullscreenChanged = Notification.Name("CuddleLampFullscreen")
}

/// Окно передаёт нажатия клавиш в JS: у обычных элементов React Native на iOS таких событий нет.
final class AppWindow: UIWindow {
    private static let keys: [(input: String, name: String)] = [
        ("\t", "Tab"),
        (UIKeyCommand.inputEscape, "Escape"),
        ("\r", "Enter"),
        ("\u{3}", "Enter"),
        (" ", "Space"),
        (UIKeyCommand.inputUpArrow, "ArrowUp"),
        (UIKeyCommand.inputDownArrow, "ArrowDown"),
        (UIKeyCommand.inputLeftArrow, "ArrowLeft"),
        (UIKeyCommand.inputRightArrow, "ArrowRight"),
    ]
    // Эти клавиши нужны и во время ввода текста, остальные тогда принадлежат полю.
    private static let typingKeys: Set<String> = ["Tab", "Escape"]

    private var isTyping = false
    private lazy var commands = makeCommands(Self.keys)
    private lazy var typingCommands = makeCommands(Self.keys.filter { Self.typingKeys.contains($0.name) })

    override var keyCommands: [UIKeyCommand]? { isTyping ? typingCommands : commands }

    override init(windowScene: UIWindowScene) {
        super.init(windowScene: windowScene)
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(startTyping), name: UITextField.textDidBeginEditingNotification, object: nil)
        center.addObserver(self, selector: #selector(stopTyping), name: UITextField.textDidEndEditingNotification, object: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("Окно создаётся только из кода") }

    private func makeCommands(_ keys: [(input: String, name: String)]) -> [UIKeyCommand] {
        let action = #selector(handleKey(_:))
        var commands = keys.map { UIKeyCommand(input: $0.input, modifierFlags: [], action: action) }
        commands.append(UIKeyCommand(input: "\t", modifierFlags: .shift, action: action))
        // Иначе Tab, Enter и стрелки забирает система фокуса iPad.
        commands.forEach { $0.wantsPriorityOverSystemBehavior = true }
        return commands
    }

    @objc private func startTyping() { isTyping = true }

    @objc private func stopTyping() { isTyping = false }

    @objc private func handleKey(_ command: UIKeyCommand) {
        guard let key = Self.keys.first(where: { $0.input == command.input }) else { return }
        NotificationCenter.default.post(name: .keyPressed, object: nil, userInfo: [
            "key": key.name,
            "isShift": command.modifierFlags.contains(.shift),
        ])
    }
}
