import { supabase } from './supabase';

const CARD_COLUMNS = 'id, slug, title, category, deity, languages, summary, cover_image_url, is_popular, created_at';
const DETAIL_COLUMNS = `${CARD_COLUMNS}, keywords, content_by_language, meaning_hindi, meaning_english, sanskrit_explanation, importance, shubh_samay, puja_vidhi_steps, benefits, audio_url, related_puja_slug, is_daily_shlok`;
const PAGE_SIZE = 12;

function requireSupabase() {
  if (!supabase) {
    throw new Error('Digital Library is not connected to Supabase yet.');
  }
  return supabase;
}

function applyLibraryFilters(query, { category, deity, language, search }) {
  let filteredQuery = query;

  if (category) filteredQuery = filteredQuery.eq('category', category);
  if (deity) filteredQuery = filteredQuery.eq('deity', deity);
  if (language) filteredQuery = filteredQuery.contains('languages', [language]);
  if (search.trim()) {
    filteredQuery = filteredQuery.textSearch('search_vector', search.trim(), {
      config: 'simple',
      type: 'websearch'
    });
  }

  return filteredQuery;
}

export async function fetchLibraryContents({
  category,
  deity,
  language,
  search = '',
  popularOnly = false,
  page = 0,
  pageSize = PAGE_SIZE
} = {}) {
  let query = requireSupabase()
    .from('library_contents')
    .select(CARD_COLUMNS, { count: 'exact' })
    .eq('is_published', true);

  query = applyLibraryFilters(query, { category, deity, language, search });
  if (popularOnly) query = query.eq('is_popular', true);

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .range(page * pageSize, ((page + 1) * pageSize) - 1);

  if (error) throw new Error(`Could not load library content: ${error.message}`);
  return { items: data || [], count: count || 0 };
}

export async function fetchDailyShloks() {
  const { data, error } = await requireSupabase()
    .from('library_contents')
    .select('id, slug, title, category, deity, languages, content_by_language, meaning_hindi, is_daily_shlok, created_at')
    .eq('is_published', true)
    .eq('is_daily_shlok', true)
    .order('created_at', { ascending: false })
    .limit(31);

  if (error) throw new Error(`Could not load the daily shlok: ${error.message}`);
  return data || [];
}

export async function fetchLibraryContentBySlug(slug) {
  const { data, error } = await requireSupabase()
    .from('library_contents')
    .select(DETAIL_COLUMNS)
    .eq('is_published', true)
    .eq('slug', slug)
    .maybeSingle();

  if (error) throw new Error(`Could not load this library page: ${error.message}`);
  return data;
}

export async function fetchRelatedLibraryContents({ slug, deity, category }) {
  const client = requireSupabase();
  const selectRelated = (field, value) => client
    .from('library_contents')
    .select(CARD_COLUMNS)
    .eq('is_published', true)
    .eq(field, value)
    .neq('slug', slug)
    .order('created_at', { ascending: false })
    .limit(4);

  const { data: deityItems, error: deityError } = await selectRelated('deity', deity);
  if (deityError) throw new Error(`Could not load related library content: ${deityError.message}`);

  const relatedItems = [...(deityItems || [])];
  if (relatedItems.length < 4) {
    const { data: categoryItems, error: categoryError } = await selectRelated('category', category);
    if (categoryError) {
      throw new Error(`Could not load related library content: ${categoryError.message}`);
    }

    for (const item of categoryItems || []) {
      if (!relatedItems.some(({ id }) => id === item.id)) relatedItems.push(item);
      if (relatedItems.length === 4) break;
    }
  }

  return relatedItems;
}

export async function fetchLibraryRatingStats() {
  if (!supabase) return {};
  const { data, error } = await supabase
    .from('reviews')
    .select('library_slug, rating')
    .not('library_slug', 'is', null)
    .eq('is_approved', true);
  if (error || !Array.isArray(data)) return {};

  const buckets = new Map();
  for (const row of data) {
    if (!row.library_slug) continue;
    const entry = buckets.get(row.library_slug) || { sum: 0, count: 0 };
    entry.sum += Number(row.rating || 5);
    entry.count += 1;
    buckets.set(row.library_slug, entry);
  }
  return Object.fromEntries(
    Array.from(buckets.entries()).map(([slug, { sum, count }]) => [
      slug,
      { avg: (sum / count).toFixed(1), count }
    ])
  );
}

export { PAGE_SIZE };
