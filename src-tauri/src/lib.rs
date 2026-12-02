use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
use serde::Serialize;
use std::time::Duration;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RemoteResourceResponse {
    pub status: u16,
    pub content_type: String,
    pub final_url: String,
    pub body_text: Option<String>,
    pub body_base64: Option<String>,
}

#[tauri::command]
async fn fetch_remote_resource(url: String) -> Result<RemoteResourceResponse, String> {
    let parsed = reqwest::Url::parse(&url).map_err(|e| format!("URL inválida: {e}"))?;
    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return Err("Solo se permiten URLs HTTP/HTTPS".to_string());
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .user_agent("EssaisAcademicReader/1.0")
        .build()
        .map_err(|e| format!("Error al crear cliente HTTP: {e}"))?;

    let response = client
        .get(parsed)
        .send()
        .await
        .map_err(|e| format!("Error de red al consultar fuente: {e}"))?;

    let status = response.status().as_u16();
    let final_url = response.url().to_string();
    let content_type = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_string();

    if !response.status().is_success() {
        return Ok(RemoteResourceResponse {
            status,
            content_type,
            final_url,
            body_text: None,
            body_base64: None,
        });
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Error al leer contenido remoto: {e}"))?;

    let is_pdf = content_type.to_lowercase().contains("application/pdf")
        || final_url.to_lowercase().ends_with(".pdf")
        || bytes.starts_with(b"%PDF");

    if is_pdf {
        Ok(RemoteResourceResponse {
            status,
            content_type,
            final_url,
            body_text: None,
            body_base64: Some(BASE64_STANDARD.encode(&bytes)),
        })
    } else {
        Ok(RemoteResourceResponse {
            status,
            content_type,
            final_url,
            body_text: Some(String::from_utf8_lossy(&bytes).into_owned()),
            body_base64: None,
        })
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![fetch_remote_resource])
        .run(tauri::generate_context!())
        .expect("error al iniciar Essais");
}
