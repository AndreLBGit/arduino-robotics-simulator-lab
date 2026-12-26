import { cleanVisit } from '../lib/visits.js';

export default ({ test, eq }) => {
  const at = 'https://lab.example',
    sent = path => cleanVisit({ type: 'pageview', url: at + path }).url;

  test('Visits: a shared project never goes out', () => {
    eq(sent('/project/new#p=SECRET'), at + '/project');
    eq(sent('/project/free-ab12'), at + '/project');
  });
  test('Visits: the page stays, and the search text goes away', () => {
    eq(sent('/'), at + '/');
    eq(sent('/lesson/7?name=x#y'), at + '/lesson/7');
    eq(cleanVisit({ type: 'pageview', url: at + '/challenge/maze' }), {
      type: 'pageview',
      url: at + '/challenge/maze'
    });
  });
};
