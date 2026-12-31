# 发布与回滚

当前本地分支 feature/v2.0，基线及本地备份标签 backup/pre-v2-38fbd2f。Git bundle 包含开发分支、main 和标签。恢复到新目录可运行 git clone -b feature/v2.0 qixiu2test.bundle qixiu2test，再从 bundle 获取标签。离线 HTML 和 bundle 都不属于 Pages 发布文件。
恢复写权限后核对远端 main、分支与标签。若 main 前移先整合并重测，正常推送开发分支和备份标签，创建面向 main 的 PR。建议标题为“汽车专业在线题库 V2.0：专项练习、模拟测试与本地学情统计”。说明引用 CHANGELOG.md、AUDIT.md 和 TEST.md。检查题库 blob 未变、必需检查及回归通过后合并。等待 Pages 部署，匿名请求首页和题库，核对版本与文件摘要，用新浏览器上下文完成答题、刷新、交卷和导出。当前未发布。
回滚前提醒学生导出 JSON。对合并提交用 git revert -m 1 合并提交号，压缩合并则用 git revert 提交号。通过新分支与 PR 回退，避免覆盖后续其他改动。验证首页、题库与备份标签，确认 Pages 和旧记录可读。旧版不识别新版进度，新版键保留，回切后可恢复。禁止强推和重写历史。
