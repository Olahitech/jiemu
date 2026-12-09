# user-data

这个目录属于你，不属于仓库。

- 用来放从解幕导出的 `.jiemu.json`、图片素材和临时备份。
- 整个目录默认被 Git 忽略，只有本说明文件和 `.gitkeep` 占位文件会被跟踪。
- 应用运行时不会读取这个目录；浏览器里的项目保存在本地 IndexedDB。
- 重要项目请同时导出到 `user-data/` 或你自己的网盘，不要只依赖浏览器存储。

目录约定：

```text
user-data/
├─ README.md          # 本文件（会被提交）
├─ projects/          # 导出的 .jiemu.json
├─ assets/            # 图片、字体等素材
└─ backups/           # 定期备份
```

> 提交前请确认 `git status` 中不包含任何 `*.jiemu.json` 或个人素材。
