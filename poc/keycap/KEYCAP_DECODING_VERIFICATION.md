# Keycap絵文字のURLデコード確認

この検証では、`#`・`*`・`1`のkeycap絵文字を含むURLをQuick Copy URLsでコピーし、Decode URLsのOff/Onで出力文字列がどう変わるかを確認する。ワークシートが文字列とケース順を自動照合する。NotepadやChromeアドレスバーへの貼り付け、目視比較は不要。

| ケース | URLに含まれる値 | デコード後の文字列 |
|---|---|---|
| hash | `%23%EF%B8%8F%E2%83%A3` | `#️⃣` |
| asterisk | `%2A%EF%B8%8F%E2%83%A3` | `*️⃣` |
| digit | `1%EF%B8%8F%E2%83%A3` | `1️⃣` |

## 準備

1. WindowsでChromeとNode.jsを使用する。
2. リポジトリのルートで `node scripts/package-extension.mjs` を実行する。
3. Chromeで `chrome://extensions/` を開く。拡張機能が未登録の場合はDeveloper modeを有効にし、**Load unpacked**からリポジトリの`dist`フォルダーを登録する。登録済みの場合はQuick Copy URLsの**Reload**を押す。
4. リポジトリのルートで `node poc/keycap/verify-keycap-decoding.mjs` を実行する。Chromeに検証用タブ3つとワークシートが開く。タブ名は`hash keycap`、`asterisk keycap`、`digit keycap`。
5. ワークシートのタブをChromeウィンドウの外へドラッグし、独立したChromeウィンドウにする。検証用タブ3つは元のウィンドウに残す。この配置により、ワークシートへ切り替えても検証用タブの選択状態が解除されない。
6. ワークシート上部にChromeとOSの検出結果が表示されることを確認する。どちらかが`Unknown`の場合は、Chromeのバージョンを`chrome://settings/help`で確認し、Windowsのバージョンを**Settings > System > About**で確認して、結果の補足メモに記録する。

検証後は起動したターミナルへ戻り、Enterを押してローカルサーバーを停止する。ポート`41740`が使用中と表示された場合は、先にそのサーバーを起動したターミナルでEnterを押して停止し、手順4をやり直す。

## Decode URLs Off

1. Chromeのタブバーで、左から`hash keycap`、`asterisk keycap`、`digit keycap`の順に並んでいることを確認する。`hash keycap`をクリックし、Ctrlキーを押したまま残り2つをクリックして、3つすべてを選択状態にする。タブの左右順を変えない。
2. 選択状態を変えずにQuick Copy URLsのポップアップを開き、Formatを**URL**、Scopeを**Selected tabs**にする。
3. Filters内の**Exclude blank URLs**、**Exclude special URLs**、**Remove duplicate URLs**、**Ignore hex digit case**をすべてOffにする。
4. Sort modeボタンを押し、一覧から**None**を選ぶ。**Reverse order**ボタンが青く強調表示されている場合は1回押してOffにする。**Decode URLs**をOffにする。
5. **Copy**を1回押す。
6. Alt+Tabでワークシート用のChromeウィンドウへ切り替える。検証用タブのウィンドウではワークシートタブをクリックしない。クリックすると選択状態が解除される。
7. ワークシートの**Decode URLs Off**パネルで**Read clipboard**を押す。Chromeがクリップボードの読み取り許可を求めた場合は**Allow**を選び、もう一度**Read clipboard**を押す。3件のURL識別子と順序が確認され、各URLがOffの期待値と自動比較される。`3/3 rows recorded.`になったことを確認する。

3件以外、順序違い、または検証用URL以外の文字列が表示された場合は保存されない。タブ選択と設定を確認し、手順5からやり直す。

## Decode URLs On

1. Quick Copy URLsのポップアップを開く。Format、Scope、Filters内の4項目、Sort mode、Reverse orderはOffと同じ状態にする。タブの選択と左右順も変えない。
2. **Decode URLs**だけをOnにする。
3. **Copy**を1回押す。
4. Alt+Tabでワークシート用のChromeウィンドウへ切り替え、**Decode URLs On**パネルで**Read clipboard**を押す。
5. 3件のURL識別子と順序が確認され、各URLがOnの期待値と自動比較される。`3/3 rows recorded.`になったことを確認する。

## 判定と結果の保存

- `implementation-result`は、コピー文字列がその条件の期待値と完全一致したことを示す。Offの期待値は元のURL、Onの期待値は現在のURLデコード処理を適用したURL。
- `encoded-input`は、元のパーセントエンコード値がコピー結果に残っていることを示す。`direct-text-only`はkeycap文字列が含まれるものの、期待するURL全体とは一致しないことを示す。`other`はこれらのどれにも一致しない結果。
- 自動判定が誤っている場合のみ**Override**を変更し、理由を**Additional notes**に記録する。ワークシートは入力・変更のたびに現在のChromeプロファイルへ保存する。
- OffとOnの両パネルが`3/3 rows recorded.`になったら、ページ下部の**Generate JSON**または**Generate Markdown**を押す。生成結果を確認し、**Download JSON**または**Copy result**で保存して検証記録に添付する。
- 以前のワークシートのOff/On文字列結果と補足メモは初回表示時に引き継ぐ。**Clear this panel's record**を押すと、その条件の保存結果だけを削除する。

出力結果を比較し、`#`・`*`を含むkeycapが元のエンコード値のまま扱われたか、デコード後の文字列として扱われたかを判断する。結果を`docs/SPEC.md`へ反映するまでは、ロードマップのT-023を完了にしない。
