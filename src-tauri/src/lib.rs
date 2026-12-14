//! ArtS13Studio: окно с плеером и каталогом, значок в трее, горячие клавиши, автообновление.
mod icons;

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WindowEvent, Wry,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

/// Играет ли сейчас музыка: от этого зависит, что делает крестик окна.
static PLAYING: AtomicBool = AtomicBool::new(false);

/// Пункт «Играть / Пауза» в меню трея, чтобы менять его подпись.
struct PlayItem(MenuItem<Wry>);

fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

/// Интерфейс сообщает, какой трек играет: обновляем подсказку и меню трея.
#[tauri::command]
fn now_playing(app: AppHandle, title: String, playing: bool) {
    PLAYING.store(playing, Ordering::Relaxed);
    if let Some(tray) = app.tray_by_id("main") {
        let tip = if title.is_empty() {
            "ArtS13Studio".to_string()
        } else if playing {
            format!("ArtS13Studio — {title}")
        } else {
            format!("ArtS13Studio — пауза: {title}")
        };
        let _ = tray.set_tooltip(Some(tip));
    }
    if let Some(item) = app.try_state::<PlayItem>() {
        let _ = item.0.set_text(if playing { "Пауза" } else { "Играть" });
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let hotkey = |code| Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), code);

    tauri::Builder::default()
        // Второй запуск не открывает новое окно, а показывает уже запущенное.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, shortcut, event| {
                    if event.state() != ShortcutState::Pressed {
                        return;
                    }
                    let command = if shortcut == &hotkey(Code::Space) {
                        "toggle"
                    } else if shortcut == &hotkey(Code::ArrowRight) {
                        "next"
                    } else if shortcut == &hotkey(Code::ArrowLeft) {
                        "prev"
                    } else {
                        return;
                    };
                    let _ = app.emit("player", command);
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![now_playing, icons::choose_icon])
        .setup(move |app| {
            // Глобальные клавиши: Ctrl+Alt+Пробел, Ctrl+Alt+→, Ctrl+Alt+←.
            // Если какую-то уже заняла другая программа, просто пропускаем её.
            for code in [Code::Space, Code::ArrowRight, Code::ArrowLeft] {
                let _ = app.global_shortcut().register(hotkey(code));
            }

            let play = MenuItem::with_id(app, "toggle", "Играть", true, None::<&str>)?;
            let prev = MenuItem::with_id(app, "prev", "Предыдущий трек", true, None::<&str>)?;
            let next = MenuItem::with_id(app, "next", "Следующий трек", true, None::<&str>)?;
            let show = MenuItem::with_id(app, "show", "Открыть ArtS13Studio", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Выйти", true, None::<&str>)?;
            let sep1 = PredefinedMenuItem::separator(app)?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let menu = Menu::with_items(app, &[&play, &prev, &next, &sep1, &show, &sep2, &quit])?;
            app.manage(PlayItem(play.clone()));

            TrayIconBuilder::with_id("main")
                .icon(app.default_window_icon().cloned().expect("нет значка приложения"))
                .tooltip("ArtS13Studio")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "toggle" | "next" | "prev" => {
                        let _ = app.emit("player", event.id.as_ref().to_string());
                    }
                    "show" => show_main(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main(tray.app_handle());
                    }
                })
                .build(app)?;
            Ok(())
        })
        // Крестик: если играет музыка — прячем окно в трей и продолжаем играть,
        // если не играет — закрываем программу.
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                if PLAYING.load(Ordering::Relaxed) {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("не удалось запустить ArtS13Studio");
}
