//! 示例文稿（演练工作区）：每次打开都在应用数据目录下重新铺一份，改动只留在这里，
//! 不碰用户的文件，也不进最近打开的文件夹（那是前端的事）。
use serde::Deserialize;
use std::io::Write;
use std::path::{Component, Path};

#[derive(Deserialize, Debug)]
pub struct DemoSheet {
    pub name: String,
    pub rows: Vec<Vec<String>>,
}

/// 一个文件：相对路径加内容（文字、base64，或者表格——写成最小的 .xlsx）
#[derive(Deserialize, Debug)]
pub struct DemoFile {
    pub rel: String,
    pub text: Option<String>,
    pub base64: Option<String>,
    pub sheets: Option<Vec<DemoSheet>>,
}

fn xml_escape(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;")
}

fn col(i: usize) -> String {
    let mut n = i + 1;
    let mut s = String::new();
    while n > 0 {
        let r = (n - 1) % 26;
        s.insert(0, (b'A' + r as u8) as char);
        n = (n - 1) / 26;
    }
    s
}

/// 最小的 .xlsx：每个单元格用行内字符串，Excel、WPS、Numbers 和 HolyMark 的预览都认得
pub fn write_xlsx(path: &Path, sheets: &[DemoSheet]) -> Result<(), String> {
    let f = std::fs::File::create(path).map_err(|e| e.to_string())?;
    let mut z = zip::ZipWriter::new(f);
    let o = zip::write::SimpleFileOptions::default();
    let mut put = |name: &str, body: String| -> Result<(), String> {
        z.start_file(name, o).map_err(|e| e.to_string())?;
        z.write_all(body.as_bytes()).map_err(|e| e.to_string())
    };
    let n = sheets.len();
    let mut types = String::from(r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>"#);
    for i in 1..=n {
        types.push_str(&format!(r#"<Override PartName="/xl/worksheets/sheet{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>"#));
    }
    types.push_str("</Types>");
    put("[Content_Types].xml", types)?;
    put("_rels/.rels", r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>"#.into())?;
    let mut wb = String::from(r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>"#);
    let mut rels = String::from(r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">"#);
    for (i, s) in sheets.iter().enumerate() {
        let k = i + 1;
        wb.push_str(&format!(r#"<sheet name="{}" sheetId="{k}" r:id="rId{k}"/>"#, xml_escape(&s.name)));
        rels.push_str(&format!(r#"<Relationship Id="rId{k}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{k}.xml"/>"#));
    }
    wb.push_str("</sheets></workbook>");
    rels.push_str("</Relationships>");
    put("xl/workbook.xml", wb)?;
    put("xl/_rels/workbook.xml.rels", rels)?;
    for (i, s) in sheets.iter().enumerate() {
        let mut x = String::from(r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>"#);
        for (r, row) in s.rows.iter().enumerate() {
            x.push_str(&format!(r#"<row r="{}">"#, r + 1));
            for (c, v) in row.iter().enumerate() {
                let at = format!("{}{}", col(c), r + 1);
                if !v.is_empty() && v.parse::<f64>().is_ok() {
                    x.push_str(&format!(r#"<c r="{at}"><v>{v}</v></c>"#));
                } else {
                    x.push_str(&format!(r#"<c r="{at}" t="inlineStr"><is><t>{}</t></is></c>"#, xml_escape(v)));
                }
            }
            x.push_str("</row>");
        }
        x.push_str("</sheetData></worksheet>");
        put(&format!("xl/worksheets/sheet{}.xml", i + 1), x)?;
    }
    z.finish().map_err(|e| e.to_string())?;
    Ok(())
}

/// 相对路径只能一层层往下走（不许绝对路径和 ..），免得写到演练目录外面
pub fn safe_rel(rel: &str) -> bool {
    let p = Path::new(rel);
    !rel.is_empty() && !p.is_absolute() && p.components().all(|c| matches!(c, Component::Normal(_)))
}

/// 清空 base 后按清单写入
pub fn lay_out(base: &Path, files: &[DemoFile]) -> Result<(), String> {
    use base64::Engine;
    if files.iter().any(|f| !safe_rel(&f.rel)) {
        return Err("示例文稿里有不合规的路径".into());
    }
    if base.exists() {
        std::fs::remove_dir_all(base).map_err(|e| e.to_string())?;
    }
    std::fs::create_dir_all(base).map_err(|e| e.to_string())?;
    for f in files {
        let p = base.join(&f.rel);
        if let Some(d) = p.parent() {
            std::fs::create_dir_all(d).map_err(|e| e.to_string())?;
        }
        if let Some(t) = &f.text {
            std::fs::write(&p, t).map_err(|e| e.to_string())?;
        } else if let Some(b) = &f.base64 {
            let bytes = base64::engine::general_purpose::STANDARD.decode(b.as_bytes()).map_err(|e| e.to_string())?;
            std::fs::write(&p, bytes).map_err(|e| e.to_string())?;
        } else if let Some(s) = &f.sheets {
            write_xlsx(&p, s)?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_escaping_paths() {
        assert!(safe_rel("正文/01 快速上手练习.md"));
        assert!(!safe_rel("../x.md"));
        assert!(!safe_rel("/etc/passwd"));
        assert!(!safe_rel("a/../../b"));
        assert!(!safe_rel(""));
    }

    #[test]
    fn column_names() {
        assert_eq!(col(0), "A");
        assert_eq!(col(25), "Z");
        assert_eq!(col(26), "AA");
    }

    #[test]
    fn lays_out_files_and_xlsx() {
        let d = tempfile::tempdir().unwrap();
        let base = d.path().join("示例文稿");
        let files = vec![
            DemoFile { rel: "正文/a.md".into(), text: Some("# 你好".into()), base64: None, sheets: None },
            DemoFile { rel: "资料/b.bin".into(), text: None, base64: Some("aGk=".into()), sheets: None },
            DemoFile {
                rel: "资料/表.xlsx".into(),
                text: None,
                base64: None,
                sheets: Some(vec![DemoSheet { name: "编码".into(), rows: vec![vec!["编号".into(), "人数".into()], vec!["P01".into(), "2".into()]] }]),
            },
        ];
        lay_out(&base, &files).unwrap();
        assert_eq!(std::fs::read_to_string(base.join("正文/a.md")).unwrap(), "# 你好");
        assert_eq!(std::fs::read(base.join("资料/b.bin")).unwrap(), b"hi");
        let f = std::fs::File::open(base.join("资料/表.xlsx")).unwrap();
        let mut z = zip::ZipArchive::new(f).unwrap();
        let mut s = String::new();
        use std::io::Read;
        z.by_name("xl/worksheets/sheet1.xml").unwrap().read_to_string(&mut s).unwrap();
        assert!(s.contains("<t>编号</t>") && s.contains("<v>2</v>"));
        // 再铺一次：旧的改动清掉
        std::fs::write(base.join("正文/a.md"), "改过").unwrap();
        lay_out(&base, &files).unwrap();
        assert_eq!(std::fs::read_to_string(base.join("正文/a.md")).unwrap(), "# 你好");
    }
}
