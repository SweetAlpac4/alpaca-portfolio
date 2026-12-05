import type { SectionId } from '../data/sections'
import { useLang } from '../i18n'
import { AlpiJukebox } from './AlpiJukebox'
import { PixelIcon } from './PixelIcon'

type Props = {
  onOpenBook: () => void
  found: number
  total: number
  showJukebox: boolean
  biome: SectionId
}

export function LanguageToggle({ onOpenBook, found, total, showJukebox, biome }: Props) {
  const { lang, setLang, t } = useLang()

  return (
    <div className="world-tools" data-jukebox-biome={biome}>
      {showJukebox && <AlpiJukebox />}
      <button
        type="button"
        className="world-tools__book"
        onClick={onOpenBook}
        aria-label={`${t('achievement_book')} (${found}/${total})`}
        aria-keyshortcuts="E"
        title={t('achievement_book')}
      >
        <PixelIcon name="book" />
        <span className="world-tools__book-label">{t('achievement_book')}</span>
        <span className="world-tools__count">{found}/{total}</span>
      </button>
      <div className="lang" role="group" aria-label={t('lang_label')}>
        <button
          type="button"
          className={`lang__btn${lang === 'en' ? ' lang__btn--active' : ''}`}
          onClick={() => setLang('en')}
          aria-pressed={lang === 'en'}
        >
          EN
        </button>
        <button
          type="button"
          className={`lang__btn${lang === 'id' ? ' lang__btn--active' : ''}`}
          onClick={() => setLang('id')}
          aria-pressed={lang === 'id'}
        >
          ID
        </button>
      </div>
    </div>
  )
}
