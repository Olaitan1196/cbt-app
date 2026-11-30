// services/questionService.js
//
// Only job: ask Supabase for questions and hand back a plain list.
// Does NOT touch the phone's local storage — that's localCache.js's job.

import { supabase } from '../lib/supabase';

const PAGE_SIZE = 1000;

export const fetchQuestionsFromSupabase = async (examBody, subject, topic = null) => {
  let all = [];
  let from = 0;

  // Supabase returns at most 1000 rows per request, so fetch page by page.
  while (true) {
    let query = supabase
      .from('questions')
      .select('*')
      .eq('exam_body', examBody)
      .eq('subject', subject)
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (topic) {
      query = query.eq('topic', topic);
    }

    const { data, error } = await query;

    if (error) {
      console.log('Error fetching questions from Supabase:', error);
      throw error;
    }

    all = all.concat(data || []);

    if (!data || data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return all;
};