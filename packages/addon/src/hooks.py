from aqt import gui_hooks, mw
from anki.hooks import addHook
from .export_notes import export_notes_json

_toolbar_state = None


def _hide_toolbar():
    global _toolbar_state
    tb = mw.toolbar.web if mw and mw.toolbar else None
    if tb is not None and tb.isVisible() and _toolbar_state is None:
        _toolbar_state = (tb.minimumHeight(), tb.maximumHeight())
        tb.setMinimumHeight(0)
        tb.setMaximumHeight(0)
        tb.hide()
        layout = tb.parentWidget().layout() if tb.parentWidget() else None
        if layout:
            layout.activate()
        if mw.mainLayout:
            mw.mainLayout.activate()


def _restore_toolbar(*_args):
    global _toolbar_state
    tb = mw.toolbar.web if mw and mw.toolbar else None
    if _toolbar_state is not None and tb is not None:
        min_h, max_h = _toolbar_state
        _toolbar_state = None
        tb.setMinimumHeight(min_h)
        tb.setMaximumHeight(max_h)
        tb.show()
        layout = tb.parentWidget().layout() if tb.parentWidget() else None
        if layout:
            layout.activate()
        if mw.mainLayout:
            mw.mainLayout.activate()


def on_js_message(handled, message, _context):
    if message == "kiku:modal:open":
        _hide_toolbar()
        return (True, None)
    if message == "kiku:modal:close":
        _restore_toolbar()
        return (True, None)
    return handled


def on_profile_loaded():
    """Auto-run export if enabled in config."""
    config = mw.addonManager.getConfig(__name__) or {}
    if config.get("export_notes_run_on_start", False):
        export_notes_json()


def register_hooks():
    addHook("profileLoaded", on_profile_loaded)
    gui_hooks.webview_did_receive_js_message.append(on_js_message)
    gui_hooks.reviewer_did_show_question.append(_restore_toolbar)
    gui_hooks.reviewer_will_end.append(_restore_toolbar)
