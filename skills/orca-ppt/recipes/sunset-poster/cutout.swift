// 把实景里的楼群抠出来：macOS 的 Vision「主体抠图」，输出和原图一样大的透明底 PNG（位置不变，和实景严丝合缝）。
// 用法：swiftc -O cutout.swift -o /tmp/cutout && /tmp/cutout art/city-xx.jpg art/tower-xx.png
// 没有 Mac 时用别的抠图工具也行，要求一样：画布大小不变、楼群以外全透明。
import Vision
import AppKit
import CoreImage
import CoreImage.CIFilterBuiltins
let a = CommandLine.arguments
let url = URL(fileURLWithPath: a[1])
let ci = CIImage(contentsOf: url)!
let req = VNGenerateForegroundInstanceMaskRequest()
let h = VNImageRequestHandler(ciImage: ci)
try h.perform([req])
guard let r = req.results?.first else { print("no subject"); exit(1) }
let buf = try r.generateMaskedImage(ofInstances: r.allInstances, from: h, croppedToInstancesExtent: false)
let out = CIImage(cvPixelBuffer: buf)
let ctx = CIContext()
try ctx.writePNGRepresentation(of: out, to: URL(fileURLWithPath: a[2]), format: .RGBA8, colorSpace: CGColorSpaceCreateDeviceRGB())
print("instances", r.allInstances.count)
