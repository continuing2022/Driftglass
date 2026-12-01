import { CRAFT_PROJECTS } from '../data/projects';
import { WorkCover } from './WorkCover';
import './coverCapture.css';

export default function CoverCapture() {
  return (
    <main className="cover-capture">
      {CRAFT_PROJECTS.map((project) => (
        <div key={project.id} data-capture={project.id}>
          <WorkCover project={project} loading="eager" />
        </div>
      ))}
    </main>
  );
}
