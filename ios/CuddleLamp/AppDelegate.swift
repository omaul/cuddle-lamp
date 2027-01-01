import UIKit
import React
import React_RCTAppDelegate
import ReactAppDependencyProvider

/// Команды для строки меню. Состав и подписи присылает JS: там известны язык и порядок сцен.
private struct AppMenu: Decodable {
    struct Item: Decodable {
        let id: String
        let title: String
        let key: String?
    }

    struct Group: Decodable {
        let title: String
        let items: [Item]
    }

    let settings: Item
    let groups: [Group]
}

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
    private var menu: AppMenu?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        // Наведение мышью приходит в JS только с событиями указателя. На iPhone мыши нет.
        RCTSetDispatchW3CPointerEvents(UIDevice.current.userInterfaceIdiom != .phone)
        NotificationCenter.default.addObserver(forName: .menuChanged, object: nil, queue: .main) { [weak self] note in
            guard let json = note.object as? String else { return }
            self?.menu = try? JSONDecoder().decode(AppMenu.self, from: Data(json.utf8))
            UIMenuSystem.main.setNeedsRebuild()
        }
        return true
    }

    override func buildMenu(with builder: UIMenuBuilder) {
        super.buildMenu(with: builder)
        guard builder.system == .main, let menu else { return }
        // Приложение не работает с документами и оформлением текста. Из «Файла» нужно только закрытие окна (⌘W).
        let close = builder.menu(for: .close)
        builder.remove(menu: .file)
        builder.remove(menu: .format)
        if let close {
            builder.insertChild(close, atStartOfMenu: .window)
        }
        let settings = UIMenu(options: .displayInline, children: [makeCommand(menu.settings)])
        if builder.menu(for: .preferences) != nil {
            builder.replace(menu: .preferences, with: settings)
        } else {
            builder.insertSibling(settings, afterMenu: .about)
        }
        for (index, group) in menu.groups.enumerated() {
            let identifier = UIMenu.Identifier("com.cuddlelamp.menu.\(index)")
            let groupMenu = UIMenu(title: group.title, identifier: identifier, children: group.items.map(makeCommand))
            builder.insertSibling(groupMenu, beforeMenu: .window)
        }
    }

    private func makeCommand(_ item: AppMenu.Item) -> UIMenuElement {
        let action = #selector(chooseCommand(_:))
        guard let key = item.key else {
            return UICommand(title: item.title, action: action, propertyList: item.id)
        }
        return UIKeyCommand(title: item.title, action: action, input: key, modifierFlags: .command, propertyList: item.id)
    }

    @objc private func chooseCommand(_ sender: UICommand) {
        NotificationCenter.default.post(name: .commandChosen, object: sender.propertyList)
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var reactDelegate: ReactNativeDelegate?
    private var reactFactory: RCTReactNativeFactory?

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let windowScene = scene as? UIWindowScene else { return }
        #if targetEnvironment(macCatalyst)
        setUpMacWindow(windowScene, session: session)
        #endif
        let delegate = ReactNativeDelegate()
        delegate.dependencyProvider = RCTAppDependencyProvider()
        let factory = RCTReactNativeFactory(delegate: delegate)
        reactDelegate = delegate
        reactFactory = factory

        let appWindow = AppWindow(windowScene: windowScene)
        window = appWindow
        factory.startReactNative(withModuleName: "CuddleLamp", in: appWindow, launchOptions: nil)
    }

    #if targetEnvironment(macCatalyst)
    private func setUpMacWindow(_ windowScene: UIWindowScene, session: UISceneSession) {
        windowScene.sizeRestrictions?.minimumSize = CGSize(width: 420, height: 640)
        windowScene.titlebar?.titleVisibility = .hidden
        // Размер задаём один раз, дальше система сама помнит, каким окно оставил человек.
        let sizeKey = "hasInitialSize"
        guard session.userInfo?[sizeKey] == nil else { return }
        session.userInfo = (session.userInfo ?? [:]).merging([sizeKey: true]) { $1 }
        let screen = windowScene.screen.bounds
        let size = CGSize(width: 1100, height: 760)
        let origin = CGPoint(x: max(0, (screen.width - size.width) / 2), y: max(0, (screen.height - size.height) / 2))
        windowScene.requestGeometryUpdate(.Mac(systemFrame: CGRect(origin: origin, size: size)))
    }
    #endif
}

/// В полном экране прячет строку состояния и полоску «домой». StatusBar из React Native на iOS этого уже не может:
/// вызовы, на которых он построен, система больше не выполняет.
final class RootViewController: UIViewController {
    private var isFullscreen = false

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
    override var prefersStatusBarHidden: Bool { isFullscreen }
    override var preferredStatusBarUpdateAnimation: UIStatusBarAnimation { .fade }
    override var prefersHomeIndicatorAutoHidden: Bool { isFullscreen }

    // React Native подставляет свой view, поэтому viewDidLoad здесь не вызывается.
    init() {
        super.init(nibName: nil, bundle: nil)
        NotificationCenter.default.addObserver(forName: .fullscreenChanged, object: nil, queue: .main) { [weak self] note in
            guard let self else { return }
            isFullscreen = note.object as? Bool ?? false
            setNeedsUpdateOfHomeIndicatorAutoHidden()
            UIView.animate(withDuration: 0.28) { self.setNeedsStatusBarAppearanceUpdate() }
        }
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("Контроллер создаётся только из кода") }
}

class ReactNativeDelegate: RCTDefaultReactNativeFactoryDelegate {
    override func createRootViewController() -> UIViewController {
        RootViewController()
    }

    override func sourceURL(for bridge: RCTBridge) -> URL? {
        bundleURL()
    }

    override func bundleURL() -> URL? {
        #if DEBUG
        RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
        #else
        Bundle.main.url(forResource: "main", withExtension: "jsbundle")
        #endif
    }
}
