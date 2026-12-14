//! У каждого оформления свой встроенный PNG и многоразмерный ICO для Проводника.
use tauri::{image::Image, AppHandle, Manager};

struct Theme {
    image: &'static [u8],
    #[cfg(windows)]
    ico: &'static [u8],
}

fn theme(name: &str) -> Option<Theme> {
    macro_rules! style {
        ($png:literal, $ico:literal) => {
            Theme {
                image: include_bytes!(concat!("../../src/", $png)),
                #[cfg(windows)]
                ico: include_bytes!(concat!("../icons/", $ico)),
            }
        };
    }
    Some(match name {
        "scarlet" => style!("app-icon.png", "icon.ico"),
        "ice" => style!("art/ice.png", "themes/ice.ico"),
        "bronze" => style!("art/bronze.png", "themes/bronze.ico"),
        "ink" => style!("art/ink.png", "themes/ink.ico"),
        "regame" => style!("art/regame.png", "themes/regame.ico"),
        _ => return None,
    })
}

#[tauri::command]
pub async fn choose_icon(app: AppHandle, name: String) -> Result<&'static str, String> {
    let choice = theme(&name).ok_or("Неизвестный значок")?;
    let image = Image::from_bytes(choice.image).map_err(|e| e.to_string())?;
    let window = app.get_webview_window("main").ok_or("Нет окна")?;
    let tray = app.tray_by_id("main").ok_or("Нет значка в трее")?;
    window.set_icon(image.clone()).map_err(|e| e.to_string())?;
    tray.set_icon(Some(image)).map_err(|e| e.to_string())?;

    #[cfg(windows)]
    {
        // Работа с Проводником вне UI-потока. Инициализируем COM в режиме STA.
        return Ok(tauri::async_runtime::spawn_blocking(move || {
            links::apply(&app, &name, choice.ico).unwrap_or("failed")
        })
        .await
        .unwrap_or("failed"));
    }
    #[cfg(not(windows))]
    Ok("app")
}

#[cfg(windows)]
mod links {
    use std::{ffi::OsString, fs, os::windows::ffi::OsStringExt, path::{Path, PathBuf}};
    use tauri::{AppHandle, Manager};
    use windows::{
        core::{HSTRING, Interface, Result},
        Win32::{
            System::Com::{CoCreateInstance, CoInitializeEx, CoUninitialize, IPersistFile,
                CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, STGM_READ},
            UI::Shell::{IShellLinkW, ShellLink, SHChangeNotify, SHCNE_UPDATEITEM, SHCNF_PATHW},
        },
    };

    fn path(buf: &[u16]) -> PathBuf {
        let n = buf.iter().position(|&x| x == 0).unwrap_or(buf.len());
        OsString::from_wide(&buf[..n]).into()
    }

    // Не создаём ярлыков и не меняем цель, параметры запуска и чужие установки.
    fn update(shortcut: &Path, exe: &Path, icon: &Path) -> Result<bool> {
        if !shortcut.is_file() || shortcut.is_symlink() {
            return Ok(false);
        }
        let file = HSTRING::from(shortcut.as_os_str());
        // COM инициализирован в вызывающем потоке. Ссылки и буфер живут до конца вызова.
        unsafe {
            let link: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?;
            let persist: IPersistFile = link.cast()?;
            persist.Load(&file, STGM_READ)?;
            let mut buf = vec![0u16; 32768];
            link.GetPath(&mut buf, std::ptr::null_mut(), 0)?;
            if path(&buf) != exe {
                return Ok(false);
            }
            let mut index = 0;
            link.GetIconLocation(&mut buf, &mut index)?;
            if index != 0 || path(&buf) != icon {
                link.SetIconLocation(&HSTRING::from(icon.as_os_str()), 0)?;
                persist.Save(&file, true)?;
                SHChangeNotify(SHCNE_UPDATEITEM, SHCNF_PATHW, Some(file.as_ptr().cast()), None);
            }
        }
        Ok(true)
    }

    pub(super) fn apply(app: &AppHandle, name: &str, data: &[u8]) -> Option<&'static str> {
        let dirs = app.path();
        let folder = dirs.app_local_data_dir().ok()?.join("icons");
        fs::create_dir_all(&folder).ok()?;
        // Разные пути не дают кэшу Проводника смешивать оформления.
        let icon = folder.join(format!("raven-{name}-v1.ico"));
        if fs::read(&icon).ok().as_deref() != Some(data) {
            fs::write(&icon, data).ok()?;
        }
        let exe = std::env::current_exe().ok()?;
        let bases = [
            dirs.desktop_dir().ok(),
            dirs.data_dir().ok().map(|p| p.join("Microsoft/Windows/Start Menu/Programs")),
            // В переносной сборке ярлык может лежать рядом с программой.
            exe.parent().map(Path::to_path_buf),
        ];
        unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED).ok().ok()? };
        let mut status = "app";
        for dir in bases.into_iter().flatten() {
            match update(&dir.join("ArtS13Studio.lnk"), &exe, &icon) {
                Ok(true) if status != "failed" => status = "updated",
                Err(_) => status = "failed",
                _ => {}
            }
        }
        unsafe { CoUninitialize() };
        Some(status)
    }
}
