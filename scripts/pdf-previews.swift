// 研修PDFの閲覧用画像を書き出す（macOS 標準の PDFKit / ImageIO のみ使用）。
// 使い方: swift scripts/pdf-previews.swift <PDF> <出力フォルダ> <名前の接頭辞> [--cover]
// 例:     swift scripts/pdf-previews.swift public/assets/pdf/sfl-lark-standard-15h.pdf public/assets/pdf/preview standard --cover
// 出力:   <接頭辞>-p01.<拡張子> … 各ページ（横幅1400px）。--cover を付けたときだけ <接頭辞>-cover.<拡張子>（1ページ目・横幅800px）も作る（表紙を一覧に出すのは通常コースだけ）
// PDFを差し替えたら必ず実行し、pdf-viewer.js のページ数・拡張子とページ上の「全◯ページ・◯MB」も合わせる。
import Foundation
import PDFKit
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count == 4 || (args.count == 5 && args[4] == "--cover"), let doc = PDFDocument(url: URL(fileURLWithPath: args[1])) else {
  FileHandle.standardError.write("usage: swift pdf-previews.swift <pdf> <outdir> <prefix> [--cover]\n".data(using: .utf8)!)
  exit(1)
}
let outDir = URL(fileURLWithPath: args[2])
let prefix = args[3]
let withCover = args.count == 5
try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

let supported = (CGImageDestinationCopyTypeIdentifiers() as? [String]) ?? []
let useWebp = supported.contains(UTType.webP.identifier)
let type = useWebp ? UTType.webP : UTType.jpeg
let ext = useWebp ? "webp" : "jpg"

func render(_ page: PDFPage, width: CGFloat) -> CGImage? {
  let box = page.bounds(for: .mediaBox)
  let scale = width / box.width
  let w = Int(box.width * scale), h = Int(box.height * scale)
  guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                            space: CGColorSpace(name: CGColorSpace.sRGB)!,
                            bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
  ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
  ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
  ctx.scaleBy(x: scale, y: scale)
  page.draw(with: .mediaBox, to: ctx)
  return ctx.makeImage()
}

func save(_ image: CGImage, _ name: String) {
  let url = outDir.appendingPathComponent(name)
  guard let dest = CGImageDestinationCreateWithURL(url as CFURL, type.identifier as CFString, 1, nil) else { return }
  CGImageDestinationAddImage(dest, image, [kCGImageDestinationLossyCompressionQuality: 0.74] as CFDictionary)
  CGImageDestinationFinalize(dest)
  print(url.path, image.width, "x", image.height)
}

for i in 0..<doc.pageCount {
  guard let page = doc.page(at: i), let img = render(page, width: 1400) else { continue }
  save(img, String(format: "%@-p%02d.%@", prefix, i + 1, ext))
  if withCover, i == 0, let cover = render(page, width: 800) { save(cover, "\(prefix)-cover.\(ext)") }
}
print("pages:", doc.pageCount, "format:", ext)
