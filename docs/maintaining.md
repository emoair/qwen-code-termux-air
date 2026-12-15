# 版本与发布 · Maintaining releases

[中文构建说明](移植与验证.md) · [English build guide](porting.en.md)

## 仓库布局 · Repository layout

| 位置 · Path | 用途 | Purpose |
| --- | --- | --- |
| `runtime/` | 随包发布的启动、自检、导入、语音和更新逻辑 | Runtime adapters shipped in the npm archive |
| `tools/` | 主机构建、校验和补丁 | Build scripts, integrity checks and bundle patches |
| `tests/` | 导入和端到端测试 | Import and end-to-end tests |
| `docs/releases/` | 每版的中英文发布说明和实测摘要 | Bilingual release notes and the tested archive checksum |
| `.github/workflows/` | 发布前验证和 GitHub Releases 上传 | Release verification and upload |
| `.cache/` · `release/` | 本地缓存和生成物，Git 忽略 | Local inputs and outputs excluded from Git |

## 发布流程

1. 使用 `X.Y.Z-termux.N`，前三段跟随官方稳定版，同一基线每次重新发行递增 N。发布标签使用 `vX.Y.Z-termux.N`。已发布的标签和归档保持不变。
2. 更新 `package.json`、中英文 README、`CHANGELOG.md` 和相应工程文档。变更官方基线时，核对 `tools/build.mjs` 里的版本、提交与 SHA-512，重新检查关键补丁和原生依赖。更新校验测试中对应的固定值。
3. 按构建说明运行单元和端到端测试。正式归档使用 Linux 本地文件系统、Node 22.22.2 和 npm 10.9.7。Windows 生成的归档可能有不同的权限位和校验值。用最终 Linux 包测试，在 `docs/releases/` 保存对应的 `vX.Y.Z-termux.N.md` 和 `vX.Y.Z-termux.N.sha256`。
4. 推送 `main` 后，单独推送对应的新版本标签。只有匹配的标签触发发布。GitHub Actions 会重建、比对 SHA-256、运行测试，再将安装包与校验文件上传到 GitHub Releases。普通提交不发布，流程不向 npm 注册表上传。

## Release procedure

1. Use `X.Y.Z-termux.N`. Follow the official stable version for the first three numbers and increment N for each rebuild of that base. Tag releases as `vX.Y.Z-termux.N`. Keep published tags and archives immutable.
2. Update `package.json`, both README files, `CHANGELOG.md` and the relevant engineering notes. When changing the upstream version, verify the commit and SHA-512 in `tools/build.mjs`, review the patches and native dependencies, and update pinned test inputs.
3. Run the unit and end-to-end checks in the build guide. Produce the release archive on a native Linux filesystem with Node 22.22.2 and npm 10.9.7. Windows file modes can change the archive checksum. Test the Linux build, then save `vX.Y.Z-termux.N.md` and `vX.Y.Z-termux.N.sha256` under `docs/releases/`.
4. Push `main`, then the single new release tag. Only matching tags trigger publication. GitHub Actions rebuilds the archive, checks its SHA-256, runs the tests and attaches the archive and checksum to a GitHub Release. Ordinary commits do not publish. The workflow does not upload to the npm registry.
