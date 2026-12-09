import { redirect } from 'next/navigation';

// Огляд is the home page now, at «/»; an old link or bookmark to /overview still finds it.
const OldOverview = () => {
  redirect('/');
};

export default OldOverview;
