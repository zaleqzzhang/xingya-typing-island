import { ArrowLeft, Compass } from 'lucide-react';
import { Layout } from './components/Layout';
import { useHashRoute } from './hooks/useHashRoute';
import { AcademyPage } from './pages/AcademyPage';
import { GrowthPage } from './pages/GrowthPage';
import { HomePage } from './pages/HomePage';
import { LessonPage } from './pages/LessonPage';
import { PracticePage } from './pages/PracticePage';
import { PracticeSessionPage } from './pages/PracticeSessionPage';
import { TeacherPage } from './pages/TeacherPage';

function NotFoundPage() {
  return (
    <div className="empty-state page-enter">
      <span className="empty-state-emoji">
        <Compass size={46} />
      </span>
      <h1>星芽在这座岛上迷路啦</h1>
      <p>这个页面不存在，回到首页重新出发吧。</p>
      <a className="btn btn-primary" href="#/home">
        <ArrowLeft size={17} /> 回到首页
      </a>
    </div>
  );
}

export default function App() {
  const { path, segments } = useHashRoute();
  const root = segments[0] ?? 'home';
  let page = <NotFoundPage />;

  if (root === 'home') page = <HomePage />;
  else if (root === 'academy') page = segments[1] ? <LessonPage lessonId={segments[1]} /> : <AcademyPage />;
  else if (root === 'practice') {
    page = segments[1] ? <PracticeSessionPage modeId={segments[1]} /> : <PracticePage />;
  } else if (root === 'teacher') page = <TeacherPage />;
  else if (root === 'growth') page = <GrowthPage />;

  return <Layout path={path}>{page}</Layout>;
}
