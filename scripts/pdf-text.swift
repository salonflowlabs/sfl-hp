// 研修PDFのページ数と本文を JSON で出す（macOS 標準の PDFKit のみ使用）。scripts/check-courses.mjs が使う。
// 使い方: swift scripts/pdf-text.swift <PDF> [<PDF> ...]
// 出力:   1ファイル1行 {"file": ..., "pages": N, "text": "..."}
import Foundation
import PDFKit

let files = Array(CommandLine.arguments.dropFirst())
if files.isEmpty {
  FileHandle.standardError.write("usage: swift pdf-text.swift <pdf> [<pdf> ...]\n".data(using: .utf8)!)
  exit(1)
}
for file in files {
  guard let doc = PDFDocument(url: URL(fileURLWithPath: file)) else {
    FileHandle.standardError.write("PDFを開けません: \(file)\n".data(using: .utf8)!)
    exit(1)
  }
  var text = ""
  for i in 0..<doc.pageCount { text += (doc.page(at: i)?.string ?? "") + "\n" }
  let row: [String: Any] = ["file": file, "pages": doc.pageCount, "text": text]
  let data = try JSONSerialization.data(withJSONObject: row)
  print(String(data: data, encoding: .utf8)!)
}
