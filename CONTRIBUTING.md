# 贡献与考据纠错指南（Contributing）

感谢你关注并愿意完善 **touhou-gensokyo--kb**！为了让本仓库长期保持**干净、客观、可检索**，请在提交 Issue 或 Pull Request 前阅读以下准则：

## 1. 资料边界原则

- **一设优先，明确标注来源**：所有角色信息、势力关系、能力机制、战绩引述均应尽量附上官方作品、公式书、访谈或 THBWiki 对应词条作为依据。
- **区分「原作事实」与「系统设计/推演」**：
  - `characters/` 及各考据报告中的事实部分严格贴合原作一设；
  - `power-system/` 中的量化评级、`factions/势力具体设计/` 中的机制设计、`calendar/` 中的原创节庆属于**面向二次创作、TRPG 与系统模拟的参考建模**，不代表官方唯一答案。
- **拒绝无依据战力论战**：不接受没有原作文本依据的“强弱踩捧”“跨作品战力对比”或情绪化争议。若对战力标定或机制解读有不同意见，请通过 Issue 提供一设原文依据进行理性讨论。

## 2. 如何提交纠错或补充

- **一设错漏 / 过时信息**：请使用 [一设考据纠错模板](.github/ISSUE_TEMPLATE/lore-correction.yml) 提交 Issue，写明文件路径、原文描述、问题点以及官方依据。
- **新增角色 / 能力 / 地点资料**：请使用 [新条目补充模板](.github/ISSUE_TEMPLATE/new-entry.yml) 提交 Issue，或直接提交 PR。

## 3. 提交 Pull Request 前的自检

1. 保持所有 `.json` 文件为 UTF-8 编码且格式合法。
2. 请勿在公开数据中引入个人本地路径、特定私有软件配置或无关推广链接。
3. 在仓库根目录运行校验脚本，确保全部通过：

```bash
python -m pip install jsonschema
python scripts/validate.py
node constellation/test.js
node locations/network/test.js
```

4. 保留第三方出处，遵循[各类资料的许可范围](NOTICE.md)及上海爱丽丝幻乐团二次创作规范。
