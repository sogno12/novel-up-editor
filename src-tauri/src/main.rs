// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(
    all(not(debug_assertions), target_os = "windows"),
    windows_subsystem = "windows"
)]

use std::io::{Read, Write};
use std::net::TcpListener;
use std::thread;
use tauri::{AppHandle, Emitter}; // ⭐️ v2 Emitter 추가

#[tauri::command]
fn start_auth_server(app: AppHandle) {
    thread::spawn(move || {
        if let Ok(listener) = TcpListener::bind("127.0.0.1:39024") {
            for stream in listener.incoming() {
                if let Ok(mut stream) = stream {
                    let mut buffer = [0; 2048];
                    if let Ok(size) = stream.read(&mut buffer) {
                        if size > 0 {
                            let request = String::from_utf8_lossy(&buffer[..size]);

                            // 1. 구글 리디렉션 처리 (브라우저에게 토큰 추출 스크립트 전달)
                            if request.starts_with("GET / ") || request.starts_with("GET /auth.html") {
                                let response = "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\n\r\n\
                                <!DOCTYPE html><html><body><h2>인증 처리 중...</h2>\
                                <script>\
                                    const hash = window.location.hash.substring(1);\
                                    if (hash) {\
                                        /* 딥링크 대신 우리가 열어둔 서버로 토큰을 쏴줍니다! */\
                                        fetch('http://127.0.0.1:39024/token?' + hash)\
                                        .then(() => { document.body.innerHTML = '<h2>인증 완료! 창을 닫고 앱으로 돌아가세요.</h2>'; window.close(); });\
                                    }\
                                </script></body></html>";
                                
                                let _ = stream.write_all(response.as_bytes());
                                let _ = stream.flush();
                            }
                            // 2. 브라우저가 보낸 토큰 수신 및 프론트엔드로 전달!
                            else if request.starts_with("GET /token?") {
                                if let Some(start) = request.find('?') {
                                    let rest = &request[start + 1..];
                                    let end = rest.find(' ').unwrap_or(rest.len());
                                    let token_data = &rest[..end]; 

                                    // ⭐️ Vue 프론트엔드로 토큰 발송!
                                    let _ = app.emit("oauth_token", token_data);
                                }

                                let response = "HTTP/1.1 200 OK\r\nAccess-Control-Allow-Origin: *\r\n\r\nOK";
                                let _ = stream.write_all(response.as_bytes());
                                let _ = stream.flush();
                                break; // 임무 완료, 서버 깔끔하게 종료
                            }
                        }
                    }
                }
            }
        }
    });
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        // 딥링크 플러그인은 이제 삭제하셔도 됩니다!
        .invoke_handler(tauri::generate_handler![start_auth_server])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}