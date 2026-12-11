import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';
import { createClient } from '@/lib/supabase/server';

export interface UlasanCard {
  title: string;
  html: string;
}

export async function GET(req: NextRequest) {
  const rumpunId = req.nextUrl.searchParams.get('rumpunId');
  const forceRefresh = req.nextUrl.searchParams.get('refresh') === '1';

  if (!rumpunId) {
    return NextResponse.json({ error: 'rumpunId wajib diisi' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // 1. Ambil data rumpun_jurusan dari Supabase
  const { data: rumpun, error: dbErr } = await supabase
    .from('rumpun_jurusan')
    .select('id, jurusan, link_ulasan, ulasan_cache, ulasan_updated_at')
    .eq('id', rumpunId)
    .single();

  if (dbErr || !rumpun) {
    return NextResponse.json({ error: 'Rumpun jurusan tidak ditemukan' }, { status: 404 });
  }

  // 2. Kembalikan dari cache jika sudah ada & tidak dipaksa refresh
  if (!forceRefresh && Array.isArray(rumpun.ulasan_cache) && rumpun.ulasan_cache.length > 0) {
    return NextResponse.json({
      source: 'cache',
      jurusan: rumpun.jurusan,
      link_ulasan: rumpun.link_ulasan,
      cards: rumpun.ulasan_cache as UlasanCard[],
    });
  }

  if (!rumpun.link_ulasan) {
    return NextResponse.json({ source: 'empty', cards: [] });
  }

  // 3. Lakukan Scraping HTML dari link_ulasan
  try {
    const res = await fetch(rumpun.link_ulasan, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
      next: { revalidate: 0 },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Gagal mengambil halaman ulasan (HTTP ${res.status})` },
        { status: 502 }
      );
    }

    const htmlText = await res.text();
    const $ = cheerio.load(htmlText);
    const cards: UlasanCard[] = [];

    $('div.card-body.text-ulasan.unselectable').each((idx, el) => {
      const $body = $(el);

      // Cari judul pada button.btn.btn-block di dalam .card induk terdekat
      let title = $body.closest('.card').find('button.btn.btn-block').first().text().trim();
      if (!title) {
        title = $body.parent().prev().find('button.btn.btn-block').first().text().trim();
      }
      if (!title) {
        title = `Ulasan Bagian ${idx + 1}`;
      }

      // Sanitasi dasar: buang script, iframe, style, dan inline event handler
      $body.find('script, style, iframe, object, embed').remove();
      $body.find('*').each((_, node) => {
        const attribs = (node as any).attribs || {};
        Object.keys(attribs).forEach((attr) => {
          if (attr.startsWith('on') || attr === 'style') {
            $(node).removeAttr(attr);
          }
        });
      });

      const cleanHtml = ($body.html() || '').trim();
      if (cleanHtml) {
        cards.push({ title, html: cleanHtml });
      }
    });

    // 4. Simpan ke cache Supabase (jika ada hasil)
    if (cards.length > 0) {
      await supabase
        .from('rumpun_jurusan')
        .update({
          ulasan_cache: cards,
          ulasan_updated_at: new Date().toISOString(),
        })
        .eq('id', rumpunId);
    }

    return NextResponse.json({
      source: 'live',
      jurusan: rumpun.jurusan,
      link_ulasan: rumpun.link_ulasan,
      cards,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: `Gagal memproses ulasan: ${err?.message || 'Unknown error'}` },
      { status: 500 }
    );
  }
}