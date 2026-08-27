#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>

// 本地内容目录 + 端口（http 源，保证 localStorage 正常持久化）
// 注意：CONTENT_DIR 是硬编码绝对路径，若移动项目文件夹需同步修改并重新构建。
static const int PORT = 8791;
static NSString *CONTENT_DIR = @"/Users/baimu/Documents/AI_Todo/四象限待办清单设计";
static NSString *START_URL = @"http://127.0.0.1:8791/index.html";

static BOOL reachable(void) {
    NSURL *url = [NSURL URLWithString:START_URL];
    if (!url) return NO;
    __block BOOL ok = NO;
    dispatch_semaphore_t sem = dispatch_semaphore_create(0);
    NSMutableURLRequest *req = [NSMutableURLRequest requestWithURL:url];
    req.timeoutInterval = 0.5;
    req.cachePolicy = NSURLRequestReloadIgnoringLocalCacheData;
    NSURLSessionDataTask *task = [[NSURLSession sharedSession] dataTaskWithRequest:req
        completionHandler:^(NSData *d, NSURLResponse *resp, NSError *e){
            if ([resp isKindOfClass:[NSHTTPURLResponse class]] &&
                ((NSHTTPURLResponse*)resp).statusCode == 200) ok = YES;
            dispatch_semaphore_signal(sem);
        }];
    [task resume];
    dispatch_semaphore_wait(sem, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.7*NSEC_PER_SEC)));
    return ok;
}

@interface AppDelegate : NSObject <NSApplicationDelegate, WKNavigationDelegate>
@property (strong) NSWindow *window;
@property (strong) WKWebView *webView;
@property (strong) NSTask *server;
@end

@implementation AppDelegate

- (void)applicationDidFinishLaunching:(NSNotification *)note {
    NSFileManager *fm = [NSFileManager defaultManager];
    if (![fm fileExistsAtPath:[CONTENT_DIR stringByAppendingString:@"/index.html"]]) {
        NSAlert *a = [[NSAlert alloc] init];
        a.messageText = @"找不到待办清单";
        a.informativeText = @"index.html 似乎被移动或删除了。\n请把「四象限待办清单设计」文件夹放回 ~/Documents/AI_Todo/。";
        a.alertStyle = NSAlertStyleCritical;
        [a runModal];
        [NSApp terminate:nil];
        return;
    }
    [self startServerIfNeeded];
    [self buildMenu];
    [self buildWindow];
    [NSApp activateIgnoringOtherApps:YES];
}

- (void)startServerIfNeeded {
    if (reachable()) return;               // 已有服务器就复用
    NSTask *t = [[NSTask alloc] init];
    t.executableURL = [NSURL fileURLWithPath:@"/usr/bin/python3"];
    t.arguments = @[@"-m", @"http.server", [NSString stringWithFormat:@"%d", PORT],
                    @"--bind", @"127.0.0.1", @"--directory", CONTENT_DIR];
    t.standardOutput = [NSFileHandle fileHandleWithNullDevice];
    t.standardError = [NSFileHandle fileHandleWithNullDevice];
    NSError *err = nil;
    if ([t launchAndReturnError:&err]) { self.server = t; }
    for (int i = 0; i < 60; i++) { if (reachable()) break; usleep(100000); }  // 最多等 6s
}

- (void)buildWindow {
    WKWebViewConfiguration *cfg = [[WKWebViewConfiguration alloc] init];
    cfg.websiteDataStore = [WKWebsiteDataStore defaultDataStore];   // 持久化 localStorage
    NSRect rect = NSMakeRect(0, 0, 1360, 900);
    self.webView = [[WKWebView alloc] initWithFrame:rect configuration:cfg];
    self.webView.navigationDelegate = self;

    self.window = [[NSWindow alloc] initWithContentRect:rect
        styleMask:(NSWindowStyleMaskTitled | NSWindowStyleMaskClosable |
                   NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable)
        backing:NSBackingStoreBuffered defer:NO];
    self.window.title = @"Todo Matrix";
    [self.window setFrameAutosaveName:@"TodoMatrixMain"];
    [self.window center];
    self.window.minSize = NSMakeSize(900, 600);
    self.window.contentView = self.webView;
    [self.window makeKeyAndOrderFront:nil];

    NSURL *u = [NSURL URLWithString:START_URL];
    [self.webView loadRequest:[NSURLRequest requestWithURL:u
        cachePolicy:NSURLRequestReloadIgnoringLocalCacheData timeoutInterval:10]];
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender { return YES; }
- (void)applicationWillTerminate:(NSNotification *)note { [self.server terminate]; }
- (BOOL)applicationShouldHandleReopen:(NSApplication *)sender hasVisibleWindows:(BOOL)flag {
    if (!flag) [self buildWindow];
    return YES;
}

- (void)buildMenu {
    NSMenu *mainMenu = [[NSMenu alloc] init];

    NSMenuItem *appItem = [[NSMenuItem alloc] init];
    [mainMenu addItem:appItem];
    NSMenu *appMenu = [[NSMenu alloc] init];
    appItem.submenu = appMenu;
    [appMenu addItemWithTitle:@"隐藏 Todo Matrix" action:@selector(hide:) keyEquivalent:@"h"];
    [appMenu addItem:[NSMenuItem separatorItem]];
    [appMenu addItemWithTitle:@"退出 Todo Matrix" action:@selector(terminate:) keyEquivalent:@"q"];

    NSMenuItem *editItem = [[NSMenuItem alloc] init];
    [mainMenu addItem:editItem];
    NSMenu *editMenu = [[NSMenu alloc] initWithTitle:@"编辑"];
    editItem.submenu = editMenu;
    [editMenu addItemWithTitle:@"撤销" action:NSSelectorFromString(@"undo:") keyEquivalent:@"z"];
    NSMenuItem *redo = [editMenu addItemWithTitle:@"重做" action:NSSelectorFromString(@"redo:") keyEquivalent:@"z"];
    redo.keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagShift;
    [editMenu addItem:[NSMenuItem separatorItem]];
    [editMenu addItemWithTitle:@"剪切" action:@selector(cut:) keyEquivalent:@"x"];
    [editMenu addItemWithTitle:@"复制" action:@selector(copy:) keyEquivalent:@"c"];
    [editMenu addItemWithTitle:@"粘贴" action:@selector(paste:) keyEquivalent:@"v"];
    [editMenu addItemWithTitle:@"全选" action:@selector(selectAll:) keyEquivalent:@"a"];

    NSApp.mainMenu = mainMenu;
}
@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        NSApplication *app = [NSApplication sharedApplication];
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];  // Dock 图标 + ⌘Tab + 运行指示点
        AppDelegate *del = [[AppDelegate alloc] init];
        app.delegate = del;
        [app run];
    }
    return 0;
}
