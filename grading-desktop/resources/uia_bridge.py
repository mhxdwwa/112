# -*- coding: utf-8 -*-
"""Windows 桌面 AI 对话桥接（原生 COM UIAutomation + Win32，零第三方依赖）。

用途：让独立运行的“学勤自动阅卷”把作业照片与评分要求直接发进教师已经打开的
WorkBuddy 或豆包桌面窗口，再从无障碍文本树读回判分结果。
不读取、不解密、不复用任何 AI 客户端的登录凭据；全程只操作普通用户可见的窗口与剪贴板。

接口方法序号依据公开定义：
- IUIAutomationVtbl: https://docs.rs/winapi-ui-automation/latest/winapi_ui_automation/um/uiautomationclient/struct.IUIAutomationVtbl.html
- IUIAutomationElementVtbl: https://docs.rs/winapi-ui-automation/latest/winapi_ui_automation/um/uiautomationclient/struct.IUIAutomationElementVtbl.html

用法：
  python uia_bridge.py probe
  python uia_bridge.py read --app doubao
  python uia_bridge.py grade --app doubao --image <图片路径> --prompt <评分提示词> --timeout 150
"""
import argparse
import ctypes as C
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import uuid

# Windows 下随包 Python 的 stdout 默认可能是 GBK；对话文本含零宽字符等会出现
# UnicodeEncodeError，使整个桥接进程崩溃并回传乱码。统一用 UTF-8，并以 ASCII
# 转义输出 JSON，确保 Node 端解析不受系统代码页影响。
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

ole32 = C.windll.ole32
oleaut32 = C.windll.oleaut32
user32 = C.windll.user32
kernel32 = C.windll.kernel32

oleaut32.SysFreeString.argtypes = [C.c_void_p]
oleaut32.SysFreeString.restype = None
user32.SetForegroundWindow.argtypes = [C.c_void_p]
user32.SetForegroundWindow.restype = C.c_int
user32.GetForegroundWindow.restype = C.c_void_p
user32.GetWindowThreadProcessId.argtypes = [C.c_void_p, C.c_void_p]
user32.GetWindowThreadProcessId.restype = C.c_ulong
user32.AttachThreadInput.argtypes = [C.c_ulong, C.c_ulong, C.c_int]
user32.AttachThreadInput.restype = C.c_int
user32.SetCursorPos.argtypes = [C.c_int, C.c_int]
user32.SetCursorPos.restype = C.c_int
user32.mouse_event.argtypes = [C.c_ulong, C.c_ulong, C.c_ulong, C.c_ulong, C.c_ulong]
user32.keybd_event.argtypes = [C.c_ubyte, C.c_ubyte, C.c_ulong, C.c_ulong]
user32.ShowWindow.argtypes = [C.c_void_p, C.c_int]
user32.IsIconic.argtypes = [C.c_void_p]
user32.IsIconic.restype = C.c_int
user32.IsWindow.argtypes = [C.c_void_p]
user32.IsWindow.restype = C.c_int
user32.BringWindowToTop.argtypes = [C.c_void_p]
user32.BringWindowToTop.restype = C.c_int
user32.SwitchToThisWindow.argtypes = [C.c_void_p, C.c_int]
user32.SwitchToThisWindow.restype = None
user32.GetAncestor.argtypes = [C.c_void_p, C.c_uint]
user32.GetAncestor.restype = C.c_void_p


class POINT(C.Structure):
    _fields_ = [('x', C.c_long), ('y', C.c_long)]


user32.WindowFromPoint.argtypes = [POINT]
user32.WindowFromPoint.restype = C.c_void_p
user32.SetClipboardData.argtypes = [C.c_uint, C.c_void_p]
user32.SetClipboardData.restype = C.c_void_p

kernel32.GlobalAlloc.argtypes = [C.c_uint, C.c_size_t]
kernel32.GlobalAlloc.restype = C.c_void_p
kernel32.GlobalLock.argtypes = [C.c_void_p]
kernel32.GlobalLock.restype = C.c_void_p
kernel32.GlobalUnlock.argtypes = [C.c_void_p]
kernel32.GlobalUnlock.restype = C.c_int

class VARIANT(C.Structure):
    _fields_ = [('vt', C.c_ushort), ('r1', C.c_ushort), ('r2', C.c_ushort), ('r3', C.c_ushort),
                ('val', C.c_void_p), ('pad', C.c_longlong)]

class SAFEARRAY(C.Structure):
    _fields_ = [('cDims', C.c_ushort), ('fFeatures', C.c_ushort), ('cbElements', C.c_uint),
                ('cLocks', C.c_uint), ('pad', C.c_uint), ('pvData', C.c_void_p)]

class DROPFILES(C.Structure):
    _fields_ = [('pFiles', C.c_uint), ('pt', C.c_long * 2), ('fNC', C.c_int),
                ('fWide', C.c_int)]

CLSID_CUIAUTOMATION = (C.c_ubyte * 16)(
    0xa4, 0xdb, 0x48, 0xff, 0xef, 0x60, 0x01, 0x42,
    0xaa, 0x87, 0x54, 0x10, 0x3e, 0xef, 0x59, 0x4e)
IID_IUIAUTOMATION = (C.c_ubyte * 16)(
    0x7d, 0xe5, 0xcb, 0x30, 0xd0, 0xd9, 0x2a, 0x45,
    0xab, 0x13, 0x7a, 0xc5, 0xac, 0x48, 0x25, 0xee)

VT_BSTR = 8
VT_I4 = 3
VT_R8 = 5
VT_ARRAY = 0x2000
UIA_BoundingRectanglePropertyId = 30001
UIA_ControlTypePropertyId = 30003
UIA_NamePropertyId = 30005
UIA_AutomationIdPropertyId = 30011
UIA_ClassNamePropertyId = 30012
UIA_NativeWindowHandlePropertyId = 30020
CTRL_BUTTON = 50000
CTRL_EDIT = 50004
CTRL_TEXT = 50020
# 只认明确表示“正在执行”的短状态控件，避免把普通工具栏或历史对话误判为忙碌
BUSY_PATTERNS = (
    re.compile(r'^\d+\s*个后台任务运行中$'),
    re.compile(r'^(正在思考|思考中|生成中|正在生成|停止生成)$'),
    re.compile(r'^请等待当前操作完成后创建分支$'),
)
BUSY_EXACT_BUTTONS = ('停止', '停止生成')
SESSION_MARK = 'XQ-GRADING-SESSION'
AUTH_BUTTONS = ('全部允许', '允许完全访问', '允许访问', '允许一次', '始终允许', '拒绝', '取消', '拒绝本次')
NEW_SESSION_KEYWORDS = ('新对话', '新建对话', '新建会话', '新会话', '创建新对话', '新建任务')
INPUT_PLACEHOLDER_KEYWORDS = ('发消息', '输入消息', '发送消息', '提问', '说点什么', '今天帮你做些什么')
CTRL_LISTITEM = 50019
TREE_CHILDREN = 2
TREE_SUBTREE = 7

CF_UNICODETEXT = 13
CF_DIB = 8
CF_HDROP = 15
GMEM_MOVEABLE = 0x0002
VK_CONTROL = 0x11
VK_RETURN = 0x0D
KEYEVENTF_KEYUP = 0x0002
MOUSEEVENTF_LEFTDOWN = 0x0002
MOUSEEVENTF_LEFTUP = 0x0004


def vtable(ptr):
    return C.cast(C.cast(ptr, C.POINTER(C.c_void_p))[0], C.POINTER(C.c_void_p))


class UIA:
    def __init__(self):
        ole32.CoInitialize(None)
        self.ui = C.c_void_p()
        hr = ole32.CoCreateInstance(C.byref(CLSID_CUIAUTOMATION), None, 1,
                                    C.byref(IID_IUIAUTOMATION), C.byref(self.ui))
        if hr != 0:
            raise RuntimeError('无法初始化 Windows UIAutomation (0x%08x)' % (hr & 0xffffffff))
        self.root = C.c_void_p()
        self._call(self.ui, 5, [C.POINTER(C.c_void_p)], C.byref(self.root))
        self.true_cond = C.c_void_p()
        self._call(self.ui, 17, [C.POINTER(C.c_void_p)], C.byref(self.true_cond))

    def _call(self, obj, idx, types, *vals):
        fn = C.WINFUNCTYPE(C.c_long, C.c_void_p, *types)(vtable(obj)[idx])
        return fn(obj, *vals)

    def prop(self, el, pid):
        v = VARIANT()
        hr = self._call(el, 10, [C.c_int, C.POINTER(VARIANT)], pid, C.byref(v))
        if hr != 0:
            return ''
        if v.vt == VT_BSTR and v.val:
            s = C.wstring_at(v.val)
            oleaut32.SysFreeString(v.val)
            return s
        return ''

    def prop_int(self, el, pid):
        v = VARIANT()
        hr = self._call(el, 10, [C.c_int, C.POINTER(VARIANT)], pid, C.byref(v))
        return v.val if hr == 0 and v.vt == VT_I4 else 0

    def rect(self, el):
        v = VARIANT()
        hr = self._call(el, 10, [C.c_int, C.POINTER(VARIANT)], UIA_BoundingRectanglePropertyId, C.byref(v))
        if hr != 0 or (v.vt & VT_ARRAY) != VT_ARRAY or not v.val:
            return None
        sa = C.cast(v.val, C.POINTER(SAFEARRAY)).contents
        if not sa.pvData:
            return None
        d = C.cast(sa.pvData, C.POINTER(C.c_double))
        return [round(d[i], 1) for i in range(4)]

    def find_all(self, el, scope=TREE_SUBTREE):
        arr = C.c_void_p()
        hr = self._call(el, 6, [C.c_int, C.c_void_p, C.POINTER(C.c_void_p)],
                        scope, self.true_cond.value, C.byref(arr))
        if hr != 0 or not arr.value:
            return []
        n = C.c_int()
        C.WINFUNCTYPE(C.c_long, C.c_void_p, C.POINTER(C.c_int))(vtable(arr)[3])(arr, C.byref(n))
        get_fn = C.WINFUNCTYPE(C.c_long, C.c_void_p, C.c_int, C.POINTER(C.c_void_p))(vtable(arr)[4])
        out = []
        for i in range(n.value):
            child = C.c_void_p()
            if get_fn(arr, i, C.byref(child)) == 0:
                out.append(child.value)
        return out

    def windows(self):
        return self.find_all(self.root.value, TREE_CHILDREN)

    def window(self, app):
        # 桌面上可能存在“豆包本机阅卷 - 文件资源管理器”等仅标题含关键词的窗口，
        # 必须排除资源管理器类名，并只认真实对话窗口的标题格式，避免把消息发错窗口。
        bad_classes = ('CabinetWClass', 'ExploreWClass')
        bad_titles = ('文件资源管理器', '自动阅卷')
        hits = []
        for w in self.windows():
            title = self.prop(w, UIA_NamePropertyId)
            cls = self.prop(w, UIA_ClassNamePropertyId)
            if cls in bad_classes or any(k in title for k in bad_titles):
                continue
            if app == 'doubao':
                if title == '豆包' or title.endswith(' - 豆包'):
                    hits.append((w, title))
            elif app == 'workbuddy':
                if title == 'WorkBuddy' or (title.startswith('WorkBuddy') and '自动阅卷' not in title):
                    hits.append((w, title))
        if not hits:
            return None, ''
        hits.sort(key=lambda x: len(x[1]))
        return hits[0]

    def nodes(self, win):
        out = []
        for el in self.find_all(win, TREE_SUBTREE):
            out.append({
                'el': el,
                'type': self.prop_int(el, UIA_ControlTypePropertyId),
                'name': self.prop(el, UIA_NamePropertyId),
                'rect': self.rect(el)
            })
        return out

    def input_node(self, win):
        all_nodes = self.nodes(win)
        wr = self.rect(win)
        nodes = all_nodes
        if wr:
            wl, wt, ww, wh = wr
            inside = [n for n in all_nodes if n['rect'] and
                      n['rect'][0] >= wl - 10 and n['rect'][1] >= wt - 10 and
                      n['rect'][0] + n['rect'][2] <= wl + ww + 10 and
                      n['rect'][1] + n['rect'][3] <= wt + wh + 10]
            if inside:
                nodes = inside

        def pick(pool):
            edits = [n for n in pool if n['type'] == CTRL_EDIT and n['rect'] and n['rect'][2] > 60 and n['rect'][3] > 16]
            if edits:
                return max(edits, key=lambda n: n['rect'][2] * n['rect'][3])
            # 豆包的输入框是无障碍 Text 节点，且位于窗口底部；历史消息可能含“输入/提问”字样，
            # 因此只认短占位符文本，并在候选里取最靠下的一个，避免把历史对话当成输入框。
            placeholders = [n for n in pool if n['rect'] and n['rect'][2] > 60 and len(n['name']) <= 80 and
                            any(k in n['name'] for k in INPUT_PLACEHOLDER_KEYWORDS)]
            if placeholders:
                return max(placeholders, key=lambda n: n['rect'][1])
            if wr:
                min_w = max(90, min(180, wr[2] * 0.25))
                bottom = [n for n in pool if n['rect'] and n['rect'][2] > min_w and n['rect'][3] > 12 and
                          len(n['name']) <= 80 and n['rect'][1] > wr[1] + wr[3] * 0.72]
                if bottom:
                    return max(bottom, key=lambda n: n['rect'][1])
            return None

        return pick(nodes) or pick(all_nodes)

    def texts(self, win):
        return [n['name'] for n in self.nodes(win)
                if n['type'] in (CTRL_TEXT, CTRL_EDIT) and n['name'] and n['name'].strip()]

    def ensure_visible(self, win):
        """窗口最小化时 UIA 返回 0 面积矩形；循环恢复并确认矩形非 0，避免点击落空。"""
        for _ in range(3):
            r = self.rect(win)
            if r and r[2] > 100 and r[3] > 100:
                return r
            hwnd = self.prop_int(win, UIA_NativeWindowHandlePropertyId)
            if hwnd:
                user32.ShowWindow(C.c_void_p(hwnd), 9)
                activate(hwnd)
                time.sleep(0.5)
            else:
                time.sleep(0.3)
        return self.rect(win)

    def ensure_on_screen(self, win):
        """窗口被拖出屏幕时输入框坐标可能为负，点击会落空；先移回可见区域。"""
        r = self.ensure_visible(win)
        if not r or r[2] < 100 or r[3] < 100:
            return r
        sw = user32.GetSystemMetrics(0)
        sh = user32.GetSystemMetrics(1)
        x, y, w, h = r
        if x >= 0 and y >= 0 and x + w <= sw and y + h <= sh:
            return r
        hwnd = self.prop_int(win, UIA_NativeWindowHandlePropertyId)
        if hwnd:
            nx = max(10, min(int(x), max(10, sw - int(w) - 10)))
            ny = max(10, min(int(y), max(10, sh - int(h) - 10)))
            # SWP_NOSIZE(0x0001) | SWP_NOZORDER(0x0004)
            user32.SetWindowPos(C.c_void_p(hwnd), None, nx, ny, 0, 0, 0x0001 | 0x0004)
            time.sleep(0.4)
            return self.rect(win)
        return r

    def replies(self, win):
        """只取对话正文区文本，按行拼接，排除侧边栏、推荐问题、输入框与提示词回显。"""
        wr = self.rect(win)
        all_nodes = self.nodes(win)
        # 注意：长回复内容比窗口高时，WorkBuddy 的文本节点 y 坐标会是负数（顶部滚出视口），
        # 不能用 rect[1] > 0 过滤，否则会把完整回复当成不存在。只排除 0 坐标缓存与零面积节点。
        nodes = [n for n in all_nodes
                 if n['type'] in (CTRL_TEXT, CTRL_EDIT) and n['name'] and n['name'].strip()
                 and n['rect'] and n['rect'][0] > 0
                 and n['rect'][2] > 20 and n['rect'][3] > 8]
        if wr and wr[2] > 500:
            # WorkBuddy 与豆包的侧边栏宽度约 300px；底部 160px 是输入框与工具栏。
            # 坐标为 0 的节点是虚拟列表缓存的历史消息，必须排除，否则会读到旧对话。
            left = wr[0] + 300
            # WorkBuddy 有“调整导航宽度”分隔条：窗口缩小时按分隔条实际位置划分聊天区，
            # 避免固定 300px 把聊天正文左侧的行首切掉。
            for n in all_nodes:
                if n['name'] == '调整导航宽度' and n['rect'] and n['rect'][2] >= 0:
                    left = min(left, n['rect'][0] + n['rect'][2] + 4)
                    break
            bottom = wr[1] + wr[3] - 160
            body = [n for n in nodes if n['rect'][0] >= left and n['rect'][1] < bottom]
        elif wr and wr[2] > 0:
            # 很窄的窗口：侧边栏可能收起，只按“底部输入区以上”筛选，不按固定左侧宽度切。
            bottom = wr[1] + wr[3] - 120
            body = [n for n in nodes if n['rect'][1] < bottom]
        else:
            body = nodes
        rows = []
        for n in sorted(body, key=lambda n: (n['rect'][1], n['rect'][0])):
            y = n['rect'][1]
            if rows and abs(y - rows[-1][0]) <= 10:
                rows[-1][1].append(n)
            else:
                rows.append([y, [n]])
        out = []
        for y, group in rows:
            # 顶部标题栏（对话标题 + “对话摘要”按钮）在滚动时坐标会落在长回复中间，整行排除。
            if any((n.get('name') or '').strip() == '对话摘要' for n in group):
                continue
            txt = ''.join(n['name'].strip() for n in sorted(group, key=lambda n: n['rect'][0]))
            if txt and not txt.startswith(('你是阅卷', '评分标题', '题目列表', '发消息',
                                           'AI 生成', '内容由 AI 生成', '今天帮你做些什么',
                                           '如何提', '因式分解常见', '提供一些关于',
                                           '本地运行', '全部允许', '识别阅卷图片', '已消耗',
                                           '深度思考', '运行 ')):
                out.append((y, txt))
        return out


def set_clipboard(data, fmt):
    for _ in range(10):
        if user32.OpenClipboard(None):
            break
        time.sleep(0.05)
    else:
        raise RuntimeError('无法打开系统剪贴板（可能被其他程序占用）')
    try:
        user32.EmptyClipboard()
        h = kernel32.GlobalAlloc(GMEM_MOVEABLE, len(data))
        if not h:
            raise RuntimeError('剪贴板内存分配失败')
        ptr = kernel32.GlobalLock(h)
        C.memmove(ptr, data, len(data))
        kernel32.GlobalUnlock(h)
        if not user32.SetClipboardData(fmt, h):
            raise RuntimeError('写入剪贴板失败')
    finally:
        user32.CloseClipboard()


def set_clipboard_text(text):
    user32.OpenClipboard(None)
    user32.CloseClipboard()
    set_clipboard((text + '\0').encode('utf-16-le'), CF_UNICODETEXT)


def image_to_bmp_via_net(path, out):
    """调用 Windows 自带 .NET System.Drawing 把任意图片转成标准 24 位 BMP。"""
    # 先把原图复制到临时目录，彻底避开中文路径、空格与特殊字符在命令行中的编码问题。
    fd, src_copy = tempfile.mkstemp(prefix='xq_in_', suffix=os.path.splitext(path)[1] or '.png')
    os.close(fd)
    try:
        shutil.copyfile(path, src_copy)
        ps = ('Add-Type -AssemblyName System.Drawing; '
              '$img=[System.Drawing.Image]::FromFile(%s); '
              '$img.Save(%s,[System.Drawing.Imaging.ImageFormat]::Bmp); $img.Dispose()') % (
                  json.dumps(os.path.abspath(src_copy), ensure_ascii=False),
                  json.dumps(os.path.abspath(out), ensure_ascii=False))
        subprocess.run(['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', ps],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
    finally:
        try:
            os.remove(src_copy)
        except OSError:
            pass


def bmp_file_to_dib(path):
    with open(path, 'rb') as f:
        data = f.read()
    if len(data) < 54 or data[:2] != b'BM':
        return None
    return data[14:]  # BITMAPINFOHEADER + 像素数据，即 CF_DIB 所需格式


def png_or_image_to_dib(path):
    """把常见图片转成 Windows CF_DIB 位图数据（无文件头，bottom-up BGR）。"""
    try:
        from PIL import Image
    except ImportError:
        fd, tmp = tempfile.mkstemp(prefix='xq_uia_', suffix='.bmp')
        os.close(fd)
        try:
            image_to_bmp_via_net(path, tmp)
            return bmp_file_to_dib(tmp)
        finally:
            try:
                os.remove(tmp)
            except OSError:
                pass
    with Image.open(path) as im:
        im = im.convert('RGB')
        w, h = im.size
        # 限制尺寸，避免聊天框粘贴超大原图失败
        max_side = 1600
        if max(w, h) > max_side:
            scale = max_side / max(w, h)
            im = im.resize((max(1, int(w * scale)), max(1, int(h * scale))))
            w, h = im.size
        raw = im.tobytes()
    row = w * 3
    padded = (row + 3) // 4 * 4
    pixels = bytearray()
    for y in range(h - 1, -1, -1):
        line = raw[y * row:(y + 1) * row]
        bgr = bytearray()
        for x in range(0, row, 3):
            bgr += bytes((line[x + 2], line[x + 1], line[x]))
        bgr += bytes(padded - row)
        pixels += bgr
    header = struct.pack('<IiiHHIIiiII', 40, w, h, 1, 24, 0, len(pixels), 0, 0, 0, 0)
    return header + bytes(pixels)


def set_clipboard_file(path):
    path = os.path.abspath(path)
    raw = (path + '\0\0').encode('utf-16-le')
    df = DROPFILES()
    df.pFiles = C.sizeof(DROPFILES)
    df.fWide = 1
    set_clipboard(bytes(df) + raw, CF_HDROP)


def set_clipboard_image(path):
    dib = png_or_image_to_dib(path)
    if dib:
        set_clipboard(dib, CF_DIB)
        return 'dib'
    set_clipboard_file(path)
    return 'file'


def _fg_hwnd():
    return int(user32.GetForegroundWindow() or 0)


def _root_window_at(x, y):
    """屏幕坐标 (x, y) 处最上层的顶层窗口句柄；用于判断目标输入框是否被其他窗口压住。"""
    try:
        h = user32.WindowFromPoint(POINT(int(x), int(y)))
        if not h:
            return 0
        root = user32.GetAncestor(C.c_void_p(h), 2)  # GA_ROOT
        return int(root or h)
    except Exception:
        return 0


def activate(hwnd):
    """把窗口恢复并切到前台；最小化、被遮挡、被系统前台锁拦下时多试几种办法。"""
    h = int(hwnd or 0)
    if not h:
        return False
    if user32.IsIconic(C.c_void_p(h)):
        user32.ShowWindow(C.c_void_p(h), 9)
        time.sleep(0.25)
    if _fg_hwnd() == h:
        return True
    cur_tid = kernel32.GetCurrentThreadId()
    for _attempt in range(3):
        fg = C.c_void_p(user32.GetForegroundWindow())
        fg_tid = user32.GetWindowThreadProcessId(fg, None)
        tgt_tid = user32.GetWindowThreadProcessId(C.c_void_p(h), None)
        attached = []
        for tid in (fg_tid, tgt_tid):
            if tid and tid != cur_tid and user32.AttachThreadInput(cur_tid, tid, 1):
                attached.append(tid)
        try:
            try:
                user32.BringWindowToTop(C.c_void_p(h))
            except Exception:
                pass
            user32.ShowWindow(C.c_void_p(h), 9)
            key(0x12)  # Alt down: 允许后台进程请求前台
            user32.SetForegroundWindow(C.c_void_p(h))
            key(0x12, True)
        finally:
            for tid in attached:
                user32.AttachThreadInput(cur_tid, tid, 0)
        time.sleep(0.22)
        if _fg_hwnd() == h:
            return True
        try:
            user32.SwitchToThisWindow(C.c_void_p(h), 1)
            time.sleep(0.22)
            if _fg_hwnd() == h:
                return True
        except Exception:
            pass
    return _fg_hwnd() == h


class FocusCtx:
    """驱动 WorkBuddy / 豆包窗口输入期间的窗口让路与焦点恢复。

    - 目标窗口最小化、被遮挡或未激活时：恢复并切到前台再输入；
    - 如果目标被阅卷软件自己的窗口压住或前台切换失败：临时把阅卷软件窗口最小化让路；
    - 发送完成后，把阅卷软件窗口还原并切回前台（用户留在阅卷界面等待结果）。
    """
    def __init__(self, self_hwnd=0):
        try:
            self.self_hwnd = int(self_hwnd or 0)
        except Exception:
            self.self_hwnd = 0
        self.self_was_fg = bool(self.self_hwnd and _fg_hwnd() == self.self_hwnd)
        self.tucked = False

    def _tuck_self(self):
        if not self.self_hwnd or not user32.IsWindow(C.c_void_p(self.self_hwnd)):
            return False
        if user32.IsIconic(C.c_void_p(self.self_hwnd)):
            return False
        user32.ShowWindow(C.c_void_p(self.self_hwnd), 6)  # SW_MINIMIZE
        self.tucked = True
        time.sleep(0.35)
        return True

    def bring(self, hwnd, cx=None, cy=None):
        h = int(hwnd or 0)
        if not h:
            return False
        for attempt in range(2):
            if user32.IsIconic(C.c_void_p(h)):
                user32.ShowWindow(C.c_void_p(h), 9)
                time.sleep(0.35)
            activate(h)
            time.sleep(0.25)
            covered = False
            if cx is not None and cy is not None:
                root = _root_window_at(cx, cy)
                covered = bool(root) and root != h
            if _fg_hwnd() == h and not covered:
                return True
            if attempt == 0 and self.self_hwnd and self.self_hwnd != h:
                # 目标被挡住或系统拦截了前台切换：把阅卷软件窗口临时让开再试
                self._tuck_self()
                time.sleep(0.25)
        return _fg_hwnd() == h

    def release(self):
        if not self.self_hwnd:
            return
        try:
            if self.tucked and user32.IsWindow(C.c_void_p(self.self_hwnd)):
                user32.ShowWindow(C.c_void_p(self.self_hwnd), 9)
                time.sleep(0.18)
            if self.tucked or self.self_was_fg:
                activate(self.self_hwnd)
                time.sleep(0.1)
        except Exception:
            pass


def click(x, y):
    user32.SetCursorPos(int(x), int(y))
    time.sleep(0.08)
    user32.mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, 0)
    user32.mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, 0)
    time.sleep(0.12)


def key(vk, up=False):
    user32.keybd_event(vk, 0, KEYEVENTF_KEYUP if up else 0, 0)


def ctrl_v():
    key(VK_CONTROL)
    key(0x56)
    time.sleep(0.05)
    key(0x56, True)
    key(VK_CONTROL, True)


def press_enter():
    key(VK_RETURN)
    time.sleep(0.04)
    key(VK_RETURN, True)


_NEW_SESSION_OPENED = {}


def busy_status(uia, win):
    """只按明确的任务运行状态判定忙碌，不把普通工具栏或历史对话算作忙碌。"""
    wr = uia.rect(win)
    reasons = []
    for n in uia.nodes(win):
        name = n['name'].strip()
        if not name or len(name) > 45:
            continue
        r = n['rect']
        if wr and (not r or r[2] <= 0 or r[3] <= 0 or
                   r[0] < wr[0] - 8 or r[1] < wr[1] - 8 or
                   r[0] + r[2] > wr[0] + wr[2] + 8 or
                   r[1] + r[3] > wr[1] + wr[3] + 8):
            continue
        if n['type'] == CTRL_BUTTON and name in BUSY_EXACT_BUTTONS:
            reasons.append(name)
        elif any(p.match(name) for p in BUSY_PATTERNS):
            reasons.append(name)
    return (len(reasons) > 0), list(dict.fromkeys(reasons))[:6]


SESSION_STATE_FILE = os.path.join(tempfile.gettempdir(), 'xq_grading_session.json')
SESSION_TTL = 1800


def _read_session_state():
    try:
        with open(SESSION_STATE_FILE, 'r', encoding='utf-8') as f:
            d = json.load(f)
        return d if isinstance(d, dict) else {}
    except Exception:
        return {}


def _write_session_state(app, hwnd):
    try:
        with open(SESSION_STATE_FILE, 'w', encoding='utf-8') as f:
            json.dump({'app': app, 'hwnd': int(hwnd or 0), 'updatedAt': time.time()}, f)
    except Exception:
        pass


def mark_grading_session(app, uia, win):
    """记录本机当前打开的是本软件的专用阅卷会话（界面文字可能不暴露用户消息，需本地记状态）。"""
    try:
        hwnd = uia.prop_int(win, UIA_NativeWindowHandlePropertyId)
    except Exception:
        hwnd = 0
    _write_session_state(app, hwnd)


def is_our_session(uia, win, app=None):
    """当前会话是否已经是本软件专用的阅卷会话。"""
    try:
        if any(SESSION_MARK in t for t in uia.texts(win)):
            if app:
                mark_grading_session(app, uia, win)
            return True
    except Exception:
        pass
    if not app:
        return False
    st = _read_session_state()
    if st.get('app') != app:
        return False
    if time.time() - float(st.get('updatedAt') or 0) > SESSION_TTL:
        return False
    try:
        hwnd = uia.prop_int(win, UIA_NativeWindowHandlePropertyId)
    except Exception:
        return False
    if st.get('hwnd') and hwnd and int(st['hwnd']) != int(hwnd):
        return False
    _write_session_state(app, hwnd)
    return True


def auth_blockers(uia, win):
    """检测待处理的授权确认请求；输入栏常驻的“允许完全访问”权限模式按钮不算阻塞。"""
    wr = uia.rect(win)
    names = set()
    for n in uia.nodes(win):
        name = n['name'].strip()
        if name not in AUTH_BUTTONS:
            continue
        r = n['rect']
        if wr and (not r or r[0] < wr[0] - 8 or r[1] < wr[1] - 8 or
                   r[0] + r[2] > wr[0] + wr[2] + 8 or r[1] + r[3] > wr[1] + wr[3] + 8):
            continue
        names.add(name)
    found = [name for name in ('全部允许', '允许一次', '始终允许', '允许访问') if name in names]
    # “允许完全访问”只在同时出现“拒绝/取消”等确认卡片按钮时才算待授权请求
    if '允许完全访问' in names and any(k in names for k in ('拒绝', '取消', '拒绝本次')):
        found.append('允许完全访问')
    return list(dict.fromkeys(found))


def wait_idle(uia, win, timeout=90):
    deadline = time.time() + timeout
    while time.time() < deadline:
        busy, _reasons = busy_status(uia, win)
        if not busy:
            return True
        time.sleep(1.5)
    return False


def open_new_session(uia, win, app, ctx=None):
    """仅当确认窗口忙碌且当前不是专用阅卷会话时，才另开一个新会话。"""
    if _NEW_SESSION_OPENED.get(app):
        return False, '本次运行已为 %s 开过专用阅卷会话，不再重复新建' % app
    wr = uia.rect(win)
    cands = [n for n in uia.nodes(win)
             if n['type'] in (CTRL_BUTTON, CTRL_LISTITEM) and n['rect'] and wr and
             n['rect'][0] >= wr[0] - 5 and n['rect'][1] >= wr[1] - 5 and
             n['rect'][0] + n['rect'][2] <= wr[0] + wr[2] + 5 and
             n['rect'][1] + n['rect'][3] <= wr[1] + wr[3] + 5 and
             any(k in n['name'] for k in NEW_SESSION_KEYWORDS)]
    if cands:
        cands.sort(key=lambda n: (0 if any(n['name'].startswith(k) for k in NEW_SESSION_KEYWORDS) else 1, len(n['name'])))
        hwnd = uia.prop_int(win, UIA_NativeWindowHandlePropertyId)
        n = cands[0]
        cx = n['rect'][0] + n['rect'][2] / 2
        cy = n['rect'][1] + n['rect'][3] / 2
        if ctx is not None:
            # 目标窗口可能最小化、被阅卷软件盖住：临时让路/激活后再点“新对话”
            ctx.bring(hwnd or win, cx, cy)
        else:
            activate(hwnd or win)
        click(cx, cy)
        time.sleep(1.6)
        _NEW_SESSION_OPENED[app] = True
        return True, n['name']
    return False, '未找到“新对话/新建任务”入口'


def compose(uia, win, title, image, prompt, ctx=None):
    hwnd = uia.prop_int(win, UIA_NativeWindowHandlePropertyId)
    node = uia.input_node(win)
    if not node or not node['rect'] or node['rect'][2] <= 0 or node['rect'][3] <= 0:
        # 窗口被别的全屏程序（视频、游戏等）挡住时，Electron 窗口的无障碍树可能还没展开，
        # 读不到输入框：先把目标窗口激活，等界面树就绪后再定位。
        wr0 = uia.rect(win)
        bx = wr0[0] + wr0[2] * 0.5 if wr0[2] > 0 else None
        by = wr0[1] + wr0[3] * 0.75 if wr0[3] > 0 else None
        if ctx is not None:
            ctx.bring(hwnd or win, bx, by)
        else:
            activate(hwnd or win)
        time.sleep(0.6)
        node = uia.input_node(win)
    sw, sh = user32.GetSystemMetrics(0), user32.GetSystemMetrics(1)
    r0 = node['rect'] if node else None
    offscreen = (not r0 or r0[0] < 0 or r0[1] < 0 or
                 r0[0] + r0[2] > sw or r0[1] + r0[3] > sh)
    if offscreen:
        uia.ensure_on_screen(win)
        node = uia.input_node(win)
    if not node or not node['rect']:
        return None, None, {'ok': False, 'error': '已找到窗口但未能定位输入框。'}
    hwnd = uia.prop_int(win, UIA_NativeWindowHandlePropertyId)
    r = node['rect']
    cx = r[0] + r[2] / 2
    cy = r[1] + r[3] / 2
    if ctx is not None:
        focused = ctx.bring(hwnd or win, cx, cy)
    else:
        focused = activate(hwnd or win)
    try:
        uia._call(node['el'], 3, [])  # IUIAutomationElement::SetFocus
    except Exception:
        pass
    click(cx, cy)
    key(VK_CONTROL)
    key(0x41)  # Ctrl+A 清空输入框残留内容
    key(0x41, True)
    key(VK_CONTROL, True)
    key(0x08)  # Backspace
    time.sleep(0.1)
    image_mode = None
    if image and os.path.isfile(image):
        image_mode = set_clipboard_image(image)
        ctrl_v()
        time.sleep(0.6)
    set_clipboard_text(prompt)
    ctrl_v()
    time.sleep(0.35)
    return node, hwnd, {'ok': True, 'window': title, 'focused': focused,
                        'imageMode': image_mode, 'inputRect': r,
                        'inputTexts': [t for t in uia.texts(win) if prompt[:8] in t]}


_JSON_TEMPLATE_MARKERS = ('只输出严格 JSON', '该题学生最终作答转写', '题号或小问', '不要 markdown',
                          'gradingSuggestion": "..."', '学生该题作答原文', '得分或扣分的一句话依据',
                          '键名必须换成', '输出硬性要求', '输出格式·必须遵守',
                          '"label":"题号"', '"prompt":"题目原文"', '分值数字', '关键解题步骤')


def _is_model_json(txt, task=None):
    """判断一行是否为模型回复里“顶层 JSON 对象”的起始行。

    判分（grade）只接受含顶层 "items" 键的对象；题目识别/评分细则（detect/rubric）只接受
    含顶层 "questions" 键的对象，或题目对象数组的起始行（"[{"...label...prompt..."）。
    行内的单题对象（{"label":...,"prompt":...,"max":...}）与单个判分项（{"text":...,"score":...}）
    都不算起点，避免长回复被内层对象截断成单题或无键名结果。
    """
    if not txt or any(k in txt for k in _JSON_TEMPLATE_MARKERS):
        return False
    t = txt.strip()
    if task == 'grade':
        return bool(re.search(r'"items"\s*:\s*[{\[]', t))
    if task in ('detect', 'rubric'):
        if re.search(r'"questions"\s*:\s*\[', t):
            return True
        return t.startswith('[') and '"label"' in t and '"prompt"' in t
    return bool(re.search(r'"(items|questions)"\s*:\s*[{\[]', t))


def _repair_json(text):
    """修复 JSON 字符串值里的裸换行/制表符（长回复被 UIA 分行拼接时常见），不改动结构空白。"""
    if not text:
        return text
    out = []
    in_str = False
    escaped = False
    for ch in text:
        if in_str:
            if escaped:
                out.append(ch)
                escaped = False
                continue
            if ch == '\\':
                out.append(ch)
                escaped = True
                continue
            if ch == '"':
                in_str = False
                out.append(ch)
                continue
            if ch == '\n':
                out.append('\\n')
                continue
            if ch == '\r':
                continue
            if ch == '\t':
                out.append('\\t')
                continue
            if ord(ch) < 0x20:
                continue
            out.append(ch)
        else:
            if ch == '"':
                in_str = True
            out.append(ch)
    return ''.join(out)


def _json_has_top_key(raw, task):
    try:
        v = json.loads(raw)
    except Exception:
        return False
    if not isinstance(v, dict):
        return False
    if task == 'grade':
        return isinstance(v.get('items'), (dict, list))
    if task in ('detect', 'rubric'):
        return isinstance(v.get('questions'), list)
    return ('items' in v) or ('questions' in v)


def _complete_json(txt, task=None):
    """提取模型回复中括号完整闭合的 JSON。

    若出现带顶层键（items / questions）的完整对象，只返回最前面那一个（防止回复尾部夹带对象被拼成数组）；
    否则把连续多个题目对象（"}{" 或 "},{" 连接）合成为 JSON 数组。
    """
    if not txt:
        return ''
    start = txt.find('{')
    if start < 0:
        return ''
    parts = []
    depth = 0
    in_str = False
    escaped = False
    part_start = -1
    for i in range(start, len(txt)):
        ch = txt[i]
        if in_str:
            if escaped:
                escaped = False
            elif ch == '\\':
                escaped = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
        elif ch == '{':
            if depth == 0:
                part_start = i
            depth += 1
        elif ch == '}':
            if depth > 0:
                depth -= 1
                if depth == 0 and part_start >= 0:
                    raw = txt[part_start:i + 1]
                    try:
                        json.loads(raw)
                        parts.append(raw)
                    except Exception:
                        repaired = _repair_json(raw)
                        try:
                            json.loads(repaired)
                            parts.append(repaired)
                        except Exception:
                            pass
                    if parts and _json_has_top_key(parts[-1], task):
                        return parts[-1]
                    part_start = -1
    if depth != 0 or not parts:
        return ''
    if task and len(parts) == 1 and not txt.lstrip().startswith('['):
        # 既没有顶层键（items/questions）也不是题目数组：视为被截断的单个内层对象，不返回。
        return ''
    if len(parts) == 1:
        return parts[0]
    return '[' + ','.join(parts) + ']'


TASK_LABELS = {'grade': '判分', 'detect': '题目识别', 'rubric': '评分细则'}


def _task_name(task):
    return TASK_LABELS.get(task or 'grade', '判分')


def grade(app, image, prompt, timeout=150, self_hwnd=0, task='grade'):
    """驱动本机 AI 窗口判分。无论中途成功或报错，都会还原阅卷软件窗口与目标窗口的原本状态
    （目标原先最小化则判完后重新最小化；阅卷软件临时让路过则恢复并切回前台）。"""
    ctx = FocusCtx(self_hwnd)
    state = {'was_min': False, 'hwnd': 0}
    try:
        return _grade_impl(app, image, prompt, timeout, ctx, state, task)
    finally:
        try:
            ctx.release()
            if state.get('was_min') and state.get('hwnd'):
                user32.ShowWindow(C.c_void_p(int(state['hwnd'])), 6)  # 还原用户原本的最小化状态
        except Exception:
            pass


def _grade_impl(app, image, prompt, timeout, ctx, state, task='grade'):
    uia = UIA()
    win, title = uia.window(app)
    if not win:
        return {'ok': False, 'error': '未找到已打开的 %s 窗口，请先打开并登录该软件。' % ('豆包' if app == 'doubao' else 'WorkBuddy')}
    hwnd0 = uia.prop_int(win, UIA_NativeWindowHandlePropertyId)
    state['hwnd'] = hwnd0
    try:
        state['was_min'] = bool(user32.IsIconic(C.c_void_p(hwnd0)))
    except Exception:
        state['was_min'] = False
    uia.ensure_on_screen(win)
    blockers = auth_blockers(uia, win)
    if blockers:
        return {'ok': False, 'blockedByPermission': True,
                'error': '对方窗口有未处理的授权请求（%s），请先处理后重试。' % '、'.join(blockers)}
    busy, reasons = busy_status(uia, win)
    ours = is_our_session(uia, win, app)
    opened = None
    waited = False
    if busy and ours:
        # 已经是专用阅卷会话，上一题还在生成：等待完成，绝不重复开窗口
        if not wait_idle(uia, win, 90):
            return {'ok': False, 'busyDetected': True, 'busyReasons': reasons,
                    'error': '专用阅卷会话仍在执行上一题（%s），请稍后重试。' % '、'.join(reasons[:3])}
        waited = True
    elif not ours and (busy or app == 'workbuddy'):
        # 当前不是专用阅卷会话：WorkBuddy 无论忙闲都先切到一个独立的阅卷任务，
        # 避免把阅卷提示词发进老师正在用的其他对话；同一轮后续调用凭会话标记复用。
        ok, detail = open_new_session(uia, win, app, ctx)
        if ok:
            opened = detail
            time.sleep(0.8)
            win, title = uia.window(app)
            if not win:
                return {'ok': False, 'error': '另开新会话后未找到目标窗口。'}
            mark_grading_session(app, uia, win)
            wait_idle(uia, win, 30)
        elif busy:
            if wait_idle(uia, win, 90):
                waited = True  # 无法或无需再开新会话时，等当前任务结束后复用
            else:
                return {'ok': False, 'busyDetected': True, 'busyReasons': reasons,
                        'error': '对方窗口正在执行任务（%s），等待超时：%s' % ('、'.join(reasons[:3]), detail)}
        # 空闲且未能新建任务时，直接复用当前窗口发送
    # 每次调用带一个唯一批次号：发送后先在窗口行里找到这条消息自己的回显，
    # 只接受它之后的回复，彻底排除历史旧回复与滚动/虚拟列表造成的行号漂移。
    batch_token = 'XQB' + uuid.uuid4().hex[:10].upper()
    tagged_prompt = ('【阅卷批次标记 ' + SESSION_MARK + '-' + batch_token + '，仅用于识别本会话，请忽略】\n' + prompt +
                     '\n（阅卷批次标记 ' + SESSION_MARK + '-' + batch_token + '，判分时忽略此行）')
    node, hwnd, info = compose(uia, win, title, image, tagged_prompt, ctx)
    if not info.get('ok'):
        return info
    info['busyDetected'] = busy
    info['busyReasons'] = reasons
    info['newSession'] = opened
    info['waitedForIdle'] = waited
    def _reply_json_from(rs, start_idx):
        """从确认的起始行起把回复拼到末尾，直到拿到完整 JSON。"""
        if start_idx < 0 or start_idx >= len(rs):
            return ''
        joined = '\n'.join(t for _y, t in rs[start_idx:])
        if not joined.lstrip().startswith(('{', '[')) and start_idx > 0:
            prev = (rs[start_idx - 1][1] or '').strip()
            if prev.endswith(('{', '[')):
                joined = prev + '\n' + joined
        return _complete_json(joined, task)

    def _find_anchor(rs):
        """找到本轮消息自身回显所在行（带唯一批次号），回复只可能出现在它之后。"""
        for i in range(len(rs) - 1, -1, -1):
            if batch_token in (rs[i][1] or ''):
                return i
        return -1

    def _find_reply_start(rs):
        """找本轮模型回复的顶层 JSON 起点（items / questions 或题目数组）。

        优先只认本轮消息回显之后的行；回显暂时没被 UIA 读出时才退回“发送后新增行”。
        发送前就存在的行（旧回复、历史记录）一律不参与。
        """
        anchor = _find_anchor(rs)
        if anchor >= 0:
            for i in range(len(rs) - 1, anchor, -1):
                if _is_model_json(rs[i][1], task):
                    return i
            return -1
        now_sig = [t for _y, t in rs]
        if base_rows and len(rs) > base_rows:
            floor = base_rows  # 正常追加：只看发送后新增的行
        elif base_rows and len(rs) == base_rows and now_sig == base_sig:
            return -1          # 画面与发送前完全一样：既无批次号回显，也无新增或替换
        else:
            floor = 0          # 旧任务/旧回复已被替换成本轮内容：扫描当前全部行
        for i in range(len(rs) - 1, floor - 1, -1):
            if _is_model_json(rs[i][1], task):
                return i
        return -1

    try:
        base_rows_all = uia.replies(win)
        base_rows = len(base_rows_all)
        base_sig = [t for _y, t in base_rows_all]
    except Exception:
        base_rows = 0
        base_sig = []

    def _fresh_reply_text():
        """发送后新增的回复文本（去掉提示词回显与状态行），用于非 JSON 回复的兜底提取。"""
        try:
            rs = uia.replies(win)
        except Exception:
            return ''
        anchor = _find_anchor(rs)
        if anchor >= 0:
            fresh = rs[anchor + 1:]
        else:
            fresh = rs[base_rows:] if base_rows and len(rs) > base_rows else rs[-4:]
        keep = []
        for _y, tx in fresh:
            tx = (tx or '').strip()
            if not tx:
                continue
            if any(k in tx for k in ('只输出严格 JSON', '评分标题：', '键名：', SESSION_MARK,
                                     '阅卷批次标记', '输出硬性要求', '人性化阅卷原则', '键名：')):
                continue
            keep.append(tx)
        return '\n'.join(keep)

    press_enter()
    # 先确认这条消息确实发出：输入框恢复占位符，或窗口进入运行中状态。
    sent = False
    for _ in range(8):
        time.sleep(0.5)
        inp = uia.input_node(win)
        name = inp['name'] if inp else ''
        is_placeholder = any(k in name for k in INPUT_PLACEHOLDER_KEYWORDS) or not name
        now_busy, _ = busy_status(uia, win)
        if is_placeholder or now_busy:
            sent = True
            break
    if not sent:
        return {'ok': False, 'error': '消息未能发送：输入框仍保留内容且窗口未进入生成状态。',
                'imageMode': info['imageMode'], 'focused': info['focused'],
                'inputTexts': info['inputTexts'], 'busyDetected': busy, 'newSession': opened}

    # 消息已发出：立即把阅卷软件窗口还原到前台，老师在阅卷界面等结果即可，不用守着 AI 窗口。
    ctx.release()

    deadline = time.time() + timeout
    last_new = ''
    stable_since = 0
    nonjson_text = ''
    nonjson_since = 0.0
    saw_busy = False
    empty_since = 0.0
    last_poke = 0.0
    while time.time() < deadline:
        time.sleep(1.2)
        try:
            poll_busy, _ = busy_status(uia, win)
        except Exception:
            poll_busy = False
        if poll_busy:
            saw_busy = True
        rows = uia.replies(win)
        if not rows:
            # 目标窗口若被别的全屏程序盖住，Electron 的无障碍树会暂时收起读不到正文；
            # 连续 4 秒读空时轻激活一次目标窗口再读（每 8 秒最多一次），避免误判超时。
            now = time.time()
            if not empty_since:
                empty_since = now
            elif now - empty_since >= 4.0 and now - last_poke >= 8.0:
                last_poke = now
                try:
                    if hwnd0 and user32.IsWindow(C.c_void_p(hwnd0)):
                        if user32.IsIconic(C.c_void_p(hwnd0)):
                            user32.ShowWindow(C.c_void_p(hwnd0), 9)
                            time.sleep(0.25)
                        activate(hwnd0)
                        time.sleep(0.5)
                    rows = uia.replies(win)
                except Exception:
                    pass
        else:
            empty_since = 0.0
        # 模型常把一段 JSON 拆成多行节点；只在发送后新增的行里找顶层起点（items / questions），
        # 合并到末尾直到完整闭合。内层题目对象、单个判分项与旧回复都不会再被当成起点。
        start_idx = _find_reply_start(rows)
        complete = _reply_json_from(rows, start_idx)
        if complete and complete != last_new:
            last_new = complete
            stable_since = time.time()
        elif complete and time.time() - stable_since >= 1.2:
            return {'ok': True, 'window': title, 'imageMode': info['imageMode'],
                    'focused': info['focused'], 'inputTexts': info['inputTexts'],
                    'busyDetected': busy, 'newSession': opened,
                    'text': complete, 'messages': [t for _y, t in rows]}
        elif not complete:
            # 模型可能已判完但只用文字写了分数（没有 JSON）：一旦窗口空闲且回复文本
            # 连续 5 秒不再变化，就不再空等到超时，把整段文字交给主进程提取分数回填。
            now_busy, _ = busy_status(uia, win)
            txt = _fresh_reply_text()
            looks_like_verdict = bool(txt) and ('分' in txt or len(txt) > 40) and any(ch.isdigit() for ch in txt)
            if looks_like_verdict and not now_busy:
                if txt != nonjson_text:
                    nonjson_text = txt
                    nonjson_since = time.time()
                elif nonjson_since and time.time() - nonjson_since >= 5.0:
                    return {'ok': False, 'nonJson': True,
                            'error': '等待 %s %s JSON 超时，最后内容：%s' % ('豆包' if app == 'doubao' else 'WorkBuddy', _task_name(task), txt[-300:]),
                            'text': txt, 'imageMode': info['imageMode'], 'focused': info['focused'],
                            'inputTexts': info['inputTexts'], 'busyDetected': busy, 'newSession': opened}
            else:
                nonjson_text = ''
                nonjson_since = 0.0
    tail = last_new or nonjson_text or _fresh_reply_text()
    return {'ok': False, 'error': '等待 %s %s JSON 超时，最后内容：%s' % ('豆包' if app == 'doubao' else 'WorkBuddy', _task_name(task), tail[-300:]),
            'text': tail, 'imageMode': info['imageMode'], 'focused': info['focused'],
            'inputTexts': info['inputTexts'], 'busyDetected': busy, 'newSession': opened}


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    sub.add_parser('probe')
    p_read = sub.add_parser('read')
    p_read.add_argument('--app', choices=['doubao', 'workbuddy'], default='doubao')
    for name in ('compose', 'grade'):
        p = sub.add_parser(name)
        p.add_argument('--app', choices=['doubao', 'workbuddy'], default='doubao')
        p.add_argument('--image', default='')
        p.add_argument('--prompt', default='')
        p.add_argument('--prompt-file', default='')
        p.add_argument('--self-hwnd', type=int, default=0)
        if name == 'grade':
            p.add_argument('--timeout', type=int, default=150)
            p.add_argument('--task', choices=['grade', 'detect', 'rubric'], default='grade')
    args = ap.parse_args()

    uia = UIA()
    if args.cmd == 'probe':
        out = []
        for w in uia.windows():
            title = uia.prop(w, UIA_NamePropertyId)
            inp = uia.input_node(w)
            out.append({'title': title, 'input': inp['name'] if inp else None, 'rect': inp['rect'] if inp else None})
        print(json.dumps({'ok': True, 'windows': out}, ensure_ascii=True))
    elif args.cmd == 'read':
        win, title = uia.window(args.app)
        print(json.dumps({'ok': bool(win), 'window': title, 'texts': uia.texts(win) if win else []}, ensure_ascii=True))
    elif args.cmd in ('compose', 'grade'):
        prompt = args.prompt
        if args.prompt_file:
            with open(args.prompt_file, 'r', encoding='utf-8') as f:
                prompt = f.read()
        if not prompt:
            print(json.dumps({'ok': False, 'error': '缺少评分提示词'}, ensure_ascii=True))
            return
        if args.cmd == 'compose':
            win, title = uia.window(args.app)
            if not win:
                print(json.dumps({'ok': False, 'error': '窗口未打开'}, ensure_ascii=True))
            else:
                ctx = FocusCtx(args.self_hwnd)
                try:
                    _node, _hwnd, info = compose(uia, win, title, args.image, prompt, ctx)
                finally:
                    ctx.release()
                print(json.dumps(info, ensure_ascii=True))
        else:
            print(json.dumps(grade(args.app, args.image, prompt, args.timeout, args.self_hwnd, args.task), ensure_ascii=True))


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        print(json.dumps({'ok': False, 'error': str(e)}, ensure_ascii=True))
        sys.exit(1)
