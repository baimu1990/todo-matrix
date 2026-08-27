#!/bin/bash
# 构建并安装 Todo Matrix.app（原生 WebKit 壳）。
# 用法: bash build.sh          -> 编译 + 组装 + 安装到 /Applications + 注册
#      bash build.sh --icon   -> 额外用 make_icon.py 从 icon-source.png 重新生成图标
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="/Applications/Todo Matrix.app"

# 1) 图标：默认复用同目录 AppIcon.icns；带 --icon 时重新生成（需 Pillow）
if [ "$1" = "--icon" ]; then
  echo "==> 生成图标"
  python3 "$HERE/make_icon.py"
  rm -rf "$HERE/AppIcon.iconset"; mkdir "$HERE/AppIcon.iconset"
  gen(){ sips -z "$2" "$2" "$HERE/icon_1024.png" --out "$HERE/AppIcon.iconset/$1" >/dev/null; }
  gen icon_16x16.png 16;    gen icon_16x16@2x.png 32
  gen icon_32x32.png 32;    gen icon_32x32@2x.png 64
  gen icon_128x128.png 128; gen icon_128x128@2x.png 256
  gen icon_256x256.png 256; gen icon_256x256@2x.png 512
  gen icon_512x512.png 512
  cp "$HERE/icon_1024.png" "$HERE/AppIcon.iconset/icon_512x512@2x.png"
  iconutil -c icns "$HERE/AppIcon.iconset" -o "$HERE/AppIcon.icns"
  # 同步更新网页 favicon
  sips -z 256 256 "$HERE/icon_1024.png" --out "$HERE/../favicon.png" >/dev/null
fi

# 2) 编译（Objective-C + clang；注意本机 swiftc 与 beta SDK 不兼容，勿用 swiftc）
echo "==> 编译 TodoMatrix"
clang -fobjc-arc -O2 -mmacosx-version-min=12.0 \
  -o "$HERE/TodoMatrix" "$HERE/main.m" -framework Cocoa -framework WebKit

# 3) 组装 .app
echo "==> 组装 app 包"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$HERE/Info.plist"   "$APP/Contents/Info.plist"
cp "$HERE/TodoMatrix"   "$APP/Contents/MacOS/TodoMatrix"
cp "$HERE/AppIcon.icns" "$APP/Contents/Resources/AppIcon.icns"
chmod +x "$APP/Contents/MacOS/TodoMatrix"

# 4) 注册到 Launch Services + 刷新 Dock 图标
LSR="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
"$LSR" -f "$APP"
touch "$APP"
killall Dock 2>/dev/null || true

echo "==> 完成。启动: open \"$APP\""
