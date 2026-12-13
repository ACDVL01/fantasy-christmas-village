# 🎄 幻想圣诞小镇 · Fantasy Christmas Village

**[在线游览](https://christmas.liuzhuoyu.top/)** · [本地运行](#本地运行) · [部署到 Cloudflare](#部署到-cloudflare)

在雪夜的广场上，打开圣诞树前闪闪发光的礼盒，镜头会跟着烟花升上夜空。坐一趟旋转木马，或转身看看出生点后面的祝福墙，给下一位访客留一句话。

小镇由 Three.js 0.180.0 程序化建模，Spark 2.4.0 绘制林间低雾与灯光光晕。使用 Vite 7 和 WebGL2，支持桌面与触屏浏览器。

## 本地运行

需要 Node.js 20.19+ 或 22.12+。

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。要预览生产构建，运行 `npm run build` 和 `npm run preview`。生产文件位于 `dist/`，可由静态服务器提供。

## 游览

开场以最近距离跟随人物。打开广场圣诞树前的闪光礼盒，镜头会自动转向烟花，并在表演结束后回到游览视角。其他礼盒各有一条祝福。

- 用 WASD、方向键或触屏方向键移动。点击可通行的地面，人物会自动绕过建筑和障碍。
- 鼠标或单指拖动可旋转视角，滚轮和双指捏合可缩放。
- 点击大圣诞树唤醒星芒。点击旋转木马的顶棚、底座或木马可上下坐骑。
- 木屋门、礼盒、雪人、古铜路灯、雪橇、院门手轮、储物间和书桌抽屉都可以点击。
- 右上角设置可切换晴昼和冬夜，控制积雪、飘雪、节日灯光和旋转木马，或切换人物跟随。重置视角可恢复开场的跟随距离。

## 祝福墙

点击屏幕正下方的「写下祝福」提交。访客 ID 会自动生成，也可以改成自己的昵称。墙在出生点后方，显示最新三条留言及访客 ID，也可从表单里点「查看祝福墙」转动镜头。打开网页时每 2 秒同步一次，自己发送的留言会立即出现。

本地开发和生产预览共用项目里的 `.wishes.local/` 目录。留言走同一个 `/api/wishes` 接口，刷新或重启本地服务后仍会保留。

访客昵称最多 18 个字符，祝福语最多 72 个字符。留言公开可见，请勿填写私人信息。昵称由访客自填，未经身份验证。

## 项目结构

| 路径 | 内容 |
| --- | --- |
| [src/](src/) | 场景、角色、寻路、烟花、祝福墙和界面 |
| [server/](server/) | 祝福接口、本地文件存储和 Cloudflare Worker |
| [shared/](shared/) | 前后端共用的留言规则 |
| [migrations/](migrations/) | Cloudflare D1 建表脚本 |
| [wrangler.example.jsonc](wrangler.example.jsonc) | 部署配置模板 |

## 部署到 Cloudflare

本地游览无需 Cloudflare 账号。仅发布静态文件（例如 GitHub Pages）可以展示场景，但共享祝福墙还需要同源的 `/api/wishes` 接口。完整部署使用 Workers 提供网页和接口，用 D1 保存留言。

1. 在仓库根目录运行 `npm ci`，然后登录 Cloudflare 并创建数据库。已有数据库可跳过创建步骤。

   ```sh
   npx wrangler@4 login
   npx wrangler@4 d1 create christmas-wishes --no-update-config
   ```

2. 将 `wrangler.example.jsonc` 复制为 `wrangler.jsonc`，把全零的 `database_id` 替换为自己的数据库 ID。若使用其他数据库名，同步修改 `database_name`，保留绑定名 `WISH_DB`。本地配置已被 Git 忽略。

3. 确认配置中的 Worker 名称和数据库属于要发布的环境，再执行以下命令。

   ```sh
   npm run build
   npx wrangler@4 d1 migrations apply WISH_DB --remote
   npx wrangler@4 deploy
   ```

4. 访问部署地址，在两个浏览器窗口中打开祝福墙。从其中一个窗口留言，检查另一个窗口能否同步显示。

公开部署前请按需配置请求限流和留言管理。当前接口会校验内容长度和格式，没有内置审核功能。
