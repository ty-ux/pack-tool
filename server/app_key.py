"""Check the Android offline SDK's AppKey without modifying its manifest."""
from pathlib import Path
from xml.etree import ElementTree


ANDROID = "{http://schemas.android.com/apk/res/android}"


def check_app_key(cfg: dict) -> tuple[str, str]:
    value = cfg["android"].get("appKey", "")
    if not isinstance(value, str):
        return "error", "Android 离线 AppKey 必须是文本。"
    app_key = value.strip()
    if any(char.isspace() or ord(char) < 32 or 0xD800 <= ord(char) <= 0xDFFF
           or char in "\ufffe\uffff" for char in app_key):
        return "error", "请粘贴完整的 Android 离线 AppKey，内容应为单行且不含空格。"

    integrate_dir = str(cfg["paths"].get("integrateDir") or "")
    manifest = Path(integrate_dir) / "simpleDemo" / "src" / "main" / "AndroidManifest.xml"
    if not integrate_dir or not manifest.is_file():
        return "error", "请先在「路径配置」选择含 AndroidManifest.xml 的离线工程。"
    try:
        root = ElementTree.parse(manifest).getroot()
    except (OSError, ValueError, LookupError, ElementTree.ParseError):
        return "error", "无法读取 AndroidManifest.xml，请检查 XML 格式。"
    application = root.find("application") if root.tag == "manifest" else None
    if application is None:
        return "error", "AndroidManifest.xml 缺少 application 节点。"
    if app_key:
        return "ok", "构建会写入当前应用配置中的 AppKey。"

    entries = [node for node in application.findall("meta-data") if node.get(ANDROID + "name") == "dcloud_appkey"]
    if len(entries) > 1:
        return "error", "清单中有多条 dcloud_appkey。请在「应用信息」填写 AppKey，构建会合并为一条。"
    if entries and entries[0].get(ANDROID + "value", "").strip():
        return "warn", "将沿用清单中已有的 AppKey，请核对 AppID、包名和签名证书 SHA-1。"
    return "error", "缺少 Android 离线 AppKey。请在「应用信息」打开 DCloud 开发者中心申请并回填。"
