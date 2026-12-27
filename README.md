# AI Prompt 提示詞案例庫

網站：https://tommy771004.github.io/prompt-cases/

## 新增一件作品

1. 在 `data/works.json` 的 `works` 裡複製一筆，改成新作品的內容。
2. 把縮圖放到 `thumbs/`，檔名和 `id` 一樣，例如 `my-game.webp`，也可以用 jpg 或 png。
3. 推上 `main`。

首頁、主題頁、件數、篩選、常見問題、結構化資料、sitemap.xml 和 llms.txt 都會一起更新，不用另外改。資料有錯時更新會停下來，網站維持原本的版本。

| 欄位 | 內容 |
| --- | --- |
| `id` | 小寫英文、數字和連字號，不能重複 |
| `title` | 作品名稱 |
| `process` | 作者說的製作過程，貼文沒寫就不用填 |
| `category` | 分類，要先列在 `categories` |
| `model`、`variant` | 模型要先列在 `models`；`variant` 是版本名稱，可以不填 |
| `author`、`maker` | X 或 Threads 帳號；貼文帳號不是製作者時才填 `maker` |
| `url` | X 或 Threads 的貼文連結，日期由它算出來 |
| `media` | 可以不填。貼文只有圖片、沒有影片時填 `image`，只有文字時填 `text` |
| `cover` | 沒有縮圖時，顯示在縮圖位置的一句介紹；`text` 一定要填 |
| `prompt_source` | `rewritten` 是作者公開後改寫，`derived` 是推導 |
| `prompt_url` | 作者公開的提示詞原文連結，`rewritten` 一定要填 |
| `no_thumb` | 不放縮圖時填原因 |
| `prompt` | 提示詞全文 |
| `stats` | 貼文數據，可以不填，見下方 |

`stats` 是從貼文頁面讀到的數字，寫成 `{"date": "2026-12-26", "views": 47123, "likes": 387, "replies": 12, "saves": 383}`。`date` 是讀取日期，`views` 是貼文被看到的次數。貼文沒有顯示的數字就不要寫，不要填 0，也不要估計；貼文只顯示概數時照寫，例如 `"likes": "1.1K"`。頁面會把一萬以上寫成「4.7 萬」。Threads 的瀏覽數只有在電腦寬度的頁面才看得到。這些數字不會自動更新。

「AI 相關教學」整類都是教學（分類裡有 `"guide": true`）。其他分類也可以放教學，例如「3D人物」同時有作品和教學，有填 `teaches` 的就當成教學。教學只放文字，不用縮圖，另外要填：

| 欄位 | 內容 |
| --- | --- |
| `group` | 主題，要先列在「AI 相關教學」的 `groups`，頁面照那裡的順序分組 |
| `teaches` | 一句話說教什麼，會顯示在卡片上 |
| `steps`、`tools` | 步驟和工具，寫成清單 |
| `process` | 關於貼文，例如長度和段數 |
| `note` | 來源註記：推廣、沒讀完、沒核對的地方，句尾不用加句號 |

## 新增模型或分類

在 `models` 加一筆就會出現在篩選裡，例如 `"Opus 5.5": { "name": "Claude Opus 5.5" }`。分類加在 `categories`，寫成 `"新分類": {}`。模型加上 `"generic": true` 表示沒寫版本或同時用好幾種工具，不會算成一種 AI。

想讓它有自己的主題頁，再加上 `topic`：

| 欄位 | 內容 |
| --- | --- |
| `slug` | 網址，小寫英文、數字和連字號，上線後不要改 |
| `h1`、`lead` | 頁面標題、標題下的一句話；`{n}` 會換成件數 |
| `intro` | 頁尾的說明 |
| `points` | 可以借用的寫法，至少 3 點，每點是 `["重點", "說明"]` |
| `start` | 建議先看的作品，每筆是 `["作品 id", "原因"]` |

文字裡寫 `[[作品 id]]` 會變成那件作品的連結。沒有寫 `topic` 就不會產生主題頁。首頁的搜尋標題在 `site.search_title`，分享圖是 `src/og.png`。

首頁的水墨背景在 `src/ink.html`，四張圖在 `src/ink/`。換景是用 WebGL 畫的水波，顏色、濃度和水波時間在 `COLOR`、`DEEP` 和 `TIME` 裡改；不想要時，把 `build.mjs` 裡的 `INK:tpl('ink.html')` 改成 `INK:''`。

## 在自己的電腦先看

需要 Node.js 20 以上，不用安裝套件。

```
node build.mjs
```

結果在 `dist/`。資料缺漏、重複或連結格式不對時，程式會列出問題並停下來。

## 分頁

每頁 21 件，在 `src/template.html` 的 `SIZE` 改。分頁只在瀏覽器裡做，`index.html` 仍然有全部作品，沒有 JavaScript 的訪客和搜尋引擎都讀得到。改 `SIZE` 時，同一個檔案 CSS 裡的 `nth-child(n+22)` 也要一起改。
