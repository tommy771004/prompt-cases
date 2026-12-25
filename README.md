# AI Prompt 提示詞案例庫

網站：https://tommy771004.github.io/prompt-cases/

## 新增一件作品

1. 在 `data/works.json` 的 `works` 裡複製一筆，改成新作品的內容。
2. 把縮圖放到 `thumbs/`，檔名和 `id` 一樣，例如 `my-game.webp`，也可以用 jpg 或 png。
3. 推上 `main`。

頁面、件數、篩選、常見問題、結構化資料、sitemap.xml 和 llms.txt 都會一起更新，不用另外改。

| 欄位 | 內容 |
| --- | --- |
| `id` | 小寫英文、數字和連字號，不能重複 |
| `title`、`category`、`process` | 作品名稱、分類、作者說的製作過程 |
| `model`、`variant` | 模型要先列在 `models`；`variant` 是版本名稱，可以不填 |
| `author`、`maker` | X 帳號；貼文帳號不是製作者時才填 `maker` |
| `url` | X 貼文連結，日期由它算出來 |
| `prompt_source` | `rewritten` 是作者公開後改寫，`derived` 是推導 |
| `prompt_url` | 作者公開的提示詞原文連結，`rewritten` 一定要填 |
| `no_thumb` | 不放縮圖時填原因 |
| `prompt` | 提示詞全文 |

## 在自己的電腦先看

需要 Node.js 20 以上，不用安裝套件。

```
node build.mjs
```

結果在 `dist/`。資料缺漏、重複或連結格式不對時，程式會列出問題並停下來。
