import { readFile } from 'node:fs/promises'
import { defineConfig } from 'vitepress'
import { faqProducts } from '../../scripts/faq-products.mjs'

const faqPages = new Map(Object.values(faqProducts).map(spec => [spec.page, spec]))
const meshGuide = 'https://horicraft.github.io/vpm/mesheraser/'

export default defineConfig({
  base: '/horicraft-docs/',
  lang: 'ja-JP',
  title: 'HoriCraft Docs',
  description: 'HoriCraft 公式ドキュメント＆よくある質問（VRChat / Unity ツール）',
  head: [['link', { rel: 'icon', href: 'data:,' }]],
  themeConfig: {
    nav: [
      { text: 'トップ', link: '/' },
      {
        text: 'MeshEraser',
        activeMatch: '^/mesheraser/',
        items: [
          { text: '概要', link: '/mesheraser/' },
          { text: 'よくある質問', link: '/mesheraser/faq/' },
          { text: 'VCC / ALCOM 導入案内', link: meshGuide }
        ]
      },
      {
        text: 'かえポン！',
        activeMatch: '^/kaepon/',
        items: [
          { text: '概要', link: '/kaepon/' },
          { text: 'よくある質問', link: '/kaepon/faq/' }
        ]
      },
      { text: 'BOOTH', link: 'https://horicraft.booth.pm/' }
    ],
    sidebar: {
      '/mesheraser/': [
        {
          text: 'MeshEraser',
          items: [
            { text: '概要', link: '/mesheraser/' },
            { text: 'よくある質問', link: '/mesheraser/faq/' },
            { text: 'VCC / ALCOM 導入案内', link: meshGuide }
          ]
        }
      ],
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
          const spec = faqPages.get(env.relativePath.replaceAll('\\', '/'))
          if (!spec) return html

          // The default indexer reads rendered Markdown before Vue SSR.
          const faqFile = new URL('../../' + spec.output, import.meta.url)
          const { items } = JSON.parse(await readFile(faqFile, 'utf8'))
          const escape = (value: string) => md.utils.escapeHtml(value)
          const sections = items.map(item => {
            const id = escape(item.id)
            const text = [spec.product, item.answer, item.warning, ...item.keywords].filter(Boolean).join(' ')
            return `<h2 id="${id}">${escape(item.question)}<a href="#${id}"></a></h2><p>${escape(text)}</p>`
          })
          return html + '\n' + sections.join('\n')
        }
      }
    }
  }
})
