import { readFile } from 'node:fs/promises'
import { defineConfig } from 'vitepress'

const faqFile = new URL('../kaepon/faq/faq.public.json', import.meta.url)

export default defineConfig({
  base: '/horicraft-docs/',
  lang: 'ja-JP',
  title: 'HoriCraft Docs',
  description: 'HoriCraft 公式ドキュメント＆よくある質問（VRChat / Unity ツール）',
  head: [['link', { rel: 'icon', href: 'data:,' }]],
  themeConfig: {
    nav: [
      { text: 'トップ', link: '/' },
      { text: 'かえポン！', link: '/kaepon/' },
      { text: 'FAQ', link: '/kaepon/faq/' },
      { text: 'BOOTH', link: 'https://horicraft.booth.pm/items/8319416' }
    ],
    sidebar: {
      '/kaepon/': [
        {
          text: 'かえポン！',
          items: [
            { text: '概要', link: '/kaepon/' },
            { text: 'よくある質問', link: '/kaepon/faq/' }
          ]
        }
      ]
    },
    outline: { label: 'このページ' },
    docFooter: { prev: '前のページ', next: '次のページ' },
    sidebarMenuLabel: 'メニュー',
    returnToTopLabel: 'ページ上部へ',
    langMenuLabel: '言語',
    darkModeSwitchLabel: '表示テーマ',
    lightModeSwitchTitle: 'ライトモードに切り替え',
    darkModeSwitchTitle: 'ダークモードに切り替え',
    skipToContentLabel: '本文へ移動',
    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: 'サイト内検索', buttonAriaLabel: 'サイト内検索' },
          modal: {
            displayDetails: '詳細を表示',
            resetButtonTitle: '検索をクリア',
            backButtonTitle: '閉じる',
            noResultsText: '一致する結果が見つかりません',
            footer: {
              selectText: '開く',
              selectKeyAriaLabel: 'Enter',
              navigateText: '移動',
              navigateUpKeyAriaLabel: '上矢印',
              navigateDownKeyAriaLabel: '下矢印',
              closeText: '閉じる',
              closeKeyAriaLabel: 'Escape'
            }
          }
        },
        miniSearch: {
          options: {
            tokenize(text) {
              const segmenter = new Intl.Segmenter('ja', { granularity: 'word' })
              return Array.from(segmenter.segment(text.normalize('NFKC')))
                .filter(part => part.isWordLike)
                .map(part => part.segment)
            }
          }
        },
        async _render(source, env, md) {
          const html = md.render(source, env)
          if (env.frontmatter?.search === false) return ''
          if (env.relativePath.replaceAll('\\', '/') !== 'kaepon/faq/index.md') return html

          // The default indexer reads rendered Markdown before Vue SSR.
          const { items } = JSON.parse(await readFile(faqFile, 'utf8'))
          const escape = (value: string) => md.utils.escapeHtml(value)
          const sections = items.map(item => {
            const text = [item.answer, item.warning, ...item.keywords].filter(Boolean).join(' ')
            return `<h2 id="${item.id}">${escape(item.question)}<a href="#${item.id}"></a></h2><p>${escape(text)}</p>`
          })
          return html + sections.join('\n')
        }
      }
    }
  }
})
