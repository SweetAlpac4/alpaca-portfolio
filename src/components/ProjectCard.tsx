import type { Project } from '../data/types'
import { useLang } from '../i18n'

export function ProjectCard({ project, variant }: { project: Project; variant?: 'cave' }) {
  const { t, pick } = useLang()

  return (
    <article className="project-card">
      <div className="project-card__frame">
        {project.image_url ? (
          <img
            src={project.image_url}
            alt={pick(project.title)}
            loading="lazy"
          />
        ) : variant === 'cave' ? (
          <div className="project-card__crystal-cover" aria-hidden="true">
            <span className="project-card__crystal" />
          </div>
        ) : (
          <div className="project-card__placeholder">
            <span>{project.year ?? 'Chest'}</span>
          </div>
        )}
      </div>

      <div className="project-card__body">
        <h3 className="project-card__title">
          {pick(project.title)}
        </h3>
        {variant === 'cave' && project.year && <span className="project-card__year">{project.year}</span>}
        <p className="project-card__desc">
          {pick(project.description)}
        </p>

        <div className="project-card__tech">
          {project.tech.slice(0, 5).map((tech) => (
            <span className="chip" key={tech}>
              {tech}
            </span>
          ))}
        </div>

        {(project.demo_url || project.repo_url) && (
          <div className="project-card__links">
            {project.demo_url && (
              <a
                href={project.demo_url}
                target="_blank"
                rel="noreferrer"
              >
                {t('live_demo')} →
              </a>
            )}
            {project.repo_url && (
              <a
                href={project.repo_url}
                target="_blank"
                rel="noreferrer"
              >
                {t('source_code')} →
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  )
}
