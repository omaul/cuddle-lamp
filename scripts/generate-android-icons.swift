// Собирает иконку Android из слоёв ios/CuddleLamp/AppIcon.icon.
// Запуск из корня проекта: swift scripts/generate-android-icons.swift
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
let assets = root.appendingPathComponent("ios/CuddleLamp/AppIcon.icon/Assets")
let res = root.appendingPathComponent("android/app/src/main/res")

func load(_ name: String) -> CGImage {
    let source = CGImageSourceCreateWithURL(assets.appendingPathComponent(name) as CFURL, nil)!
    return CGImageSourceCreateImageAtIndex(source, 0, nil)!
}

func save(_ image: CGImage, _ url: URL) {
    try! FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    let destination = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(destination, image, nil)
    CGImageDestinationFinalize(destination)
}

func render(_ size: Int, _ draw: (CGContext, CGFloat) -> Void) -> CGImage {
    let context = CGContext(
        data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    context.interpolationQuality = .high
    draw(context, CGFloat(size))
    return context.makeImage()!
}

/// Самая дальняя от центра точка рисунка с заметной непрозрачностью, доля от стороны.
func farthestPoint(_ image: CGImage, alphaThreshold: UInt8) -> CGFloat {
    let data = CFDataGetBytePtr(image.dataProvider!.data)!
    let half = CGFloat(image.width) / 2
    var farthest: CGFloat = 0
    for y in 0..<image.height {
        for x in 0..<image.width where data[y * image.bytesPerRow + x * 4 + 3] > alphaThreshold {
            farthest = max(farthest, hypot(CGFloat(x) + 0.5 - half, CGFloat(y) + 0.5 - half))
        }
    }
    return farthest / CGFloat(image.width)
}

// Слои в том же порядке, что в icon.json, снизу вверх. Тёмный и тонированный варианты не нужны.
let background = load("Default00_Background.png")
let lamp = ["Default01_RearShell.png", "Default02_InnerCradle.png", "Default03_LightCore.png", "Default04_FrontShell.png"]
    .map(load)

func drawLamp(_ context: CGContext, _ rect: CGRect) {
    for layer in lamp { context.draw(layer, in: rect) }
}

// Адаптивная иконка: холст 108 dp, маска лаунчера оставляет видимыми средние 72 dp.
// Лампу вписываем в круг 60 dp, чтобы до края круглой маски оставался воздух.
// Слабое свечение по краям можно обрезать, плотную часть рисунка — нет.
let reach = farthestPoint(render(1024) { context, side in drawLamp(context, CGRect(x: 0, y: 0, width: side, height: side)) },
                          alphaThreshold: 64)
let lampScale = min(1, (60.0 / 108.0 / 2) / reach)

func lampRect(_ side: CGFloat) -> CGRect {
    let size = side * lampScale
    return CGRect(x: (side - size) / 2, y: (side - size) / 2, width: size, height: size)
}

for (density, scale) in [("mdpi", 1.0), ("hdpi", 1.5), ("xhdpi", 2.0), ("xxhdpi", 3.0), ("xxxhdpi", 4.0)] {
    let folder = res.appendingPathComponent("mipmap-\(density)")
    let layerSide = Int(108 * scale)
    save(render(layerSide) { context, side in
        context.draw(background, in: CGRect(x: 0, y: 0, width: side, height: side))
    }, folder.appendingPathComponent("ic_launcher_background.png"))
    save(render(layerSide) { context, side in drawLamp(context, lampRect(side)) },
         folder.appendingPathComponent("ic_launcher_foreground.png"))

    // Обычная иконка для Android 7: 48 dp, та же картинка в скруглённом квадрате и в круге.
    for (file, isRound) in [("ic_launcher.png", false), ("ic_launcher_round.png", true)] {
        save(render(Int(48 * scale)) { context, side in
            let inset = side * 2 / 48
            let shape = CGRect(x: inset, y: inset, width: side - inset * 2, height: side - inset * 2)
            let radius = isRound ? shape.width / 2 : shape.width * 0.2
            context.addPath(CGPath(roundedRect: shape, cornerWidth: radius, cornerHeight: radius, transform: nil))
            context.clip()
            let full = shape.width * 108 / 72
            let canvas = CGRect(x: shape.midX - full / 2, y: shape.midY - full / 2, width: full, height: full)
            context.draw(background, in: canvas)
            drawLamp(context, lampRect(full).offsetBy(dx: canvas.minX, dy: canvas.minY))
        }, folder.appendingPathComponent(file))
    }
}
print("Готово, масштаб лампы \(String(format: "%.3f", lampScale))")
