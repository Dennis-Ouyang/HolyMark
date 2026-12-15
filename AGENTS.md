# HolyMark 发布检查

每次推送到 main 前，先阅读 README.md，确认「发布」要求，再对照最新 origin/main 和上次发布内容检查本次变更。

- 按 CLAUDE.md 的语义化版本规则确定新版本，同步 package.json、package-lock.json、src-tauri/Cargo.toml、src-tauri/Cargo.lock 和 src-tauri/tauri.conf.json。
- 在 CHANGELOG.md 顶部按现有格式写入版本、日期和面向用户的分类更新说明。
- 推送前确认版本高于远端，五个文件的版本一致，发布脚本能提取本版说明。版本和说明随改动一起推送。
- 回复用户时注明新旧版本号、更新内容和验证结果，区分源码推送与安装包发布状态。
