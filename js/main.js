// ===== SUPABASE =====
const supabaseClient = window.supabase.createClient(
    'https://pzrorgqgegrapjynajip.supabase.co',
'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB6cm9yZ3FnZWdyYXBqeW5hamlwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ2OTg4MzMsImV4cCI6MjEwMDI3NDgzM30.o92MhBBMXE91wJwzZbYzHiw77ogYtOlDW3-NEM3RBVk'
);

let currentUser = null;

// ===== СЕССИЯ =====
async function checkSession() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    currentUser = session?.user || null;
    updateUI();
    if (currentUser) loadProfile();
}

function updateUI() {
    const authBtns = document.getElementById('authButtons');
    const userMenu = document.getElementById('userMenu');
    if (!authBtns || !userMenu) return;
    if (currentUser) {
        authBtns.style.display = 'none';
        userMenu.style.display = 'flex';
    } else {
        authBtns.style.display = 'flex';
        userMenu.style.display = 'none';
    }
}

// ===== РЕГИСТРАЦИЯ =====
async function register(name, email, password) {
    const { error } = await supabaseClient.auth.signUp({
        email, password,
        options: { data: { full_name: name } }
    });

    if (error) {
        showFormError(error.message);
        return;
    }

    document.getElementById('successMsg').style.display = 'block';
    document.getElementById('regForm').style.display = 'none';
}

// ===== ВХОД =====
async function login(email, password) {
    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });

    if (error) {
        showFormError(error.message);
        return;
    }

    window.location.href = 'tours.html';
}

// ===== ВЫХОД =====
async function logout() {
    await supabaseClient.auth.signOut();
    window.location.href = 'index.html';
}

// ===== ПРОФИЛЬ =====
async function loadProfile() {
    if (!currentUser) return;
    const { data } = await supabaseClient.from('profiles').select('*').eq('id', currentUser.id).single();
    if (!data) return;

    if (document.getElementById('profileName')) document.getElementById('profileName').textContent = data.full_name || '—';
    if (document.getElementById('profileEmail')) document.getElementById('profileEmail').textContent = data.email;
    if (document.getElementById('editName')) document.getElementById('editName').value = data.full_name || '';
    if (document.getElementById('editPhone')) document.getElementById('editPhone').value = data.phone || '';

    // Аватарка
    if (data.avatar_url) {
        updateAvatarPreview(data.avatar_url);
    }
    
    const initial = document.getElementById('profileInitial');
    if (initial) {
        initial.textContent = data.avatar_url ? '' : (data.full_name || '✈')[0].toUpperCase();
    }
}

async function saveProfile() {
    const name = document.getElementById('editName').value;
    const phone = document.getElementById('editPhone').value;
    await supabaseClient.from('profiles').update({ full_name: name, phone }).eq('id', currentUser.id);
    showToast('Профиль сохранён ✅');
}

// ===== АВАТАР =====
async function uploadAvatar(event) {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) { showToast('Файл слишком большой (макс. 3 МБ)'); return; }
    if (!file.type.startsWith('image/')) { showToast('Можно загружать только картинки'); return; }

    showToast('Загружаю фото...');

    // Удаляем старую аватарку
    const { data: profile } = await supabaseClient.from('profiles').select('avatar_url').eq('id', currentUser.id).single();
    if (profile?.avatar_url) {
        try {
            const oldPath = profile.avatar_url.split('/').pop();
            await supabaseClient.storage.from('avatars').remove([oldPath]);
        } catch (e) {}
    }

    // Загружаем новую
    const fileExt = file.name.split('.').pop().toLowerCase();
    const fileName = `${currentUser.id}_${Date.now()}.${fileExt}`;

    const { error } = await supabaseClient.storage
        .from('avatars')
        .upload(fileName, file, { cacheControl: '3600', upsert: true });

    if (error) { showToast('Ошибка загрузки'); return; }

    // Получаем URL
    const { data: urlData } = supabaseClient.storage.from('avatars').getPublicUrl(fileName);
    const avatarUrl = urlData.publicUrl;

    // Сохраняем в профиль
    await supabaseClient.from('profiles').update({ avatar_url: avatarUrl }).eq('id', currentUser.id);

    // Обновляем отображение
    updateAvatarPreview(avatarUrl);
    showToast('Фото обновлено! 📷');
}

function updateAvatarPreview(url) {
    const avatarPreview = document.getElementById('avatarPreview');
    const initial = document.getElementById('profileInitial');
    
    if (avatarPreview && url) {
        avatarPreview.style.backgroundImage = `url(${url})`;
        avatarPreview.style.backgroundSize = 'cover';
        avatarPreview.style.backgroundPosition = 'center';
        if (initial) initial.style.display = 'none';
    }
}

// ===== ТУРЫ =====
async function loadTours() {
    const grid = document.getElementById('toursGrid');
    if (!grid) return;
    
    const { data } = await supabaseClient.from('tours').select('*').order('id');
    
    if (!data?.length) {
        grid.innerHTML = '<p style="text-align:center;grid-column:1/-1;padding:40px;">Туров пока нет</p>';
        return;
    }

    grid.innerHTML = data.map(t => `
        <div class="tour-card" onclick="location.href='tour-detail.html?id=${t.id}'">
            <div class="tour-card-img" style="${t.image_url ? `background-image:url(${t.image_url});background-size:cover;background-position:center;` : 'background:linear-gradient(135deg,#FFF1EB,#FFE0D5);'}">
                ${!t.image_url ? t.image_emoji : ''}
            </div>
            ${t.badge ? `<span class="tour-card-badge">${t.badge}</span>` : ''}
            <div class="tour-card-body">
                <div class="tour-card-location">📍 ${t.location}, ${t.country}</div>
                <h3>${t.title}</h3>
                <div class="tour-card-info">
                    <span>⭐ ${t.rating}</span>
                    <span>⏱ ${t.days} дней</span>
                </div>
                <div class="tour-card-footer">
                    <span class="tour-price">от ${t.price.toLocaleString()} ₽ <small>/чел</small></span>
                    <span class="btn btn-primary">Подробнее</span>
                </div>
            </div>
        </div>
    `).join('');
}

async function loadTourDetail() {
    const id = new URLSearchParams(window.location.search).get('id');
    if (!id) return;
    
    const { data: tour } = await supabaseClient.from('tours').select('*').eq('id', id).single();
    if (!tour) return;
    
    document.title = tour.title + ' · Wanderlust';
    
    const imageStyle = tour.image_url 
        ? `background-image:url(${tour.image_url});background-size:cover;background-position:center;` 
        : 'background:linear-gradient(135deg,#FFF1EB,#FFE0D5);';
    
    document.getElementById('tourDetail').innerHTML = `
        <div class="tour-detail-image" style="${imageStyle}">
            ${!tour.image_url ? tour.image_emoji : ''}
        </div>
        <div class="tour-detail-info">
            <div class="tour-card-location">📍 ${tour.location}, ${tour.country}</div>
            <h1>${tour.title}</h1>
            <div class="tour-detail-meta">
                <span>⭐ ${tour.rating} (${tour.reviews_count} отзывов)</span>
                <span>⏱ ${tour.days} дней</span>
                <span>👥 до ${tour.max_people} чел.</span>
            </div>
            <div class="tour-detail-price">от ${tour.price.toLocaleString()} ₽</div>
            <p class="tour-detail-desc">${tour.full_description || tour.description}</p>
            <p class="tour-includes-title">Что включено:</p>
            <ul class="tour-includes">${(tour.includes || []).map(i => `<li>${i}</li>`).join('')}</ul>
            <div class="tour-detail-actions">
                <button class="btn btn-primary" onclick="bookTour(${tour.id},${tour.price})">✈️ Забронировать</button>
                <button class="btn btn-outline" onclick="toggleFavorite(${tour.id})" id="favBtn">🤍 В избранное</button>
            </div>
        </div>
    `;
    
    if (currentUser) {
        const { data: fav } = await supabaseClient.from('favorites').select('id').eq('user_id', currentUser.id).eq('tour_id', id).maybeSingle();
        if (fav) document.getElementById('favBtn').innerHTML = '❤️ В избранном';
    }
    
    loadReviews(id);
}

// ===== ПОПУЛЯРНЫЕ ТУРЫ НА ГЛАВНОЙ =====
async function loadPopularTours() {
    const grid = document.getElementById('popularTours');
    if (!grid) return;
    
    const { data } = await supabaseClient.from('tours').select('*').order('id').limit(3);
    
    if (!data?.length) return;

    grid.innerHTML = data.map(t => `
        <div class="tour-card" onclick="location.href='tour-detail.html?id=${t.id}'">
            <div class="tour-card-img" style="${t.image_url ? `background-image:url(${t.image_url});background-size:cover;background-position:center;` : 'background:linear-gradient(135deg,#FFF1EB,#FFE0D5);'}">
                ${!t.image_url ? t.image_emoji : ''}
            </div>
            ${''}
            <div class="tour-card-body">
                <div class="tour-card-location">📍 ${t.location}, ${t.country}</div>
                <h3>${t.title}</h3>
                <div class="tour-card-info">
                    <span>⭐ ${t.rating}</span>
                    <span>⏱ ${t.days} дней</span>
                </div>
                <div class="tour-card-footer">
                    <span class="tour-price">от ${t.price.toLocaleString()} ₽ <small>/чел</small></span>
                    <span class="btn btn-primary">Подробнее</span>
                </div>
            </div>
        </div>
    `).join('');
}

// ===== БРОНИРОВАНИЕ =====
function bookTour(tourId, price) {
    if (!currentUser) { showToast('Войдите для бронирования'); return; }
    document.getElementById('bookingTourId').value = tourId;
    document.getElementById('bookingPrice').textContent = price.toLocaleString() + ' ₽';
    document.getElementById('bookingTotal').textContent = price.toLocaleString() + ' ₽';
    document.getElementById('bookingModal').classList.add('active');
}

function updateBookingTotal() {
    const people = parseInt(document.getElementById('bookingPeople').value) || 1;
    const price = parseInt(document.getElementById('bookingPrice').textContent.replace(/\D/g,''));
    document.getElementById('bookingTotal').textContent = (price * people).toLocaleString() + ' ₽';
}

function closeBooking() { document.getElementById('bookingModal').classList.remove('active'); }

async function submitBooking() {
    const tourId = document.getElementById('bookingTourId').value;
    const people = document.getElementById('bookingPeople').value;
    const phone = document.getElementById('bookingPhone').value;
    const total = parseInt(document.getElementById('bookingTotal').textContent.replace(/\D/g,''));
    if (!phone) { showToast('Укажите телефон'); return; }
    await supabaseClient.from('bookings').insert([{ user_id: currentUser.id, tour_id: tourId, people, total_price: total, phone }]);
    await supabaseClient.from('profiles').update({ phone }).eq('id', currentUser.id);
    showToast('Тур забронирован! ✈️');
    closeBooking();
}

// ===== ИЗБРАННОЕ =====
async function toggleFavorite(tourId) {
    if (!currentUser) { showToast('Войдите'); return; }
    const { data: existing } = await supabaseClient.from('favorites').select('id').eq('user_id', currentUser.id).eq('tour_id', tourId).maybeSingle();
    const btn = document.getElementById('favBtn');
    if (existing) {
        await supabaseClient.from('favorites').delete().eq('id', existing.id);
        if (btn) btn.innerHTML = '🤍 В избранное';
    } else {
        await supabaseClient.from('favorites').insert([{ user_id: currentUser.id, tour_id: tourId }]);
        if (btn) btn.innerHTML = '❤️ В избранном';
    }
}

// ===== ОТЗЫВЫ =====
let selectedRating = 0;
function setRating(r) { selectedRating = r; document.querySelectorAll('#starRating span').forEach((s,i) => { s.textContent = i < r ? '★' : '☆'; s.classList.toggle('active', i < r); }); }
async function submitReview() {
    const id = new URLSearchParams(window.location.search).get('id');
    const text = document.getElementById('reviewText').value;
    if (!selectedRating || !text) { showToast('Поставьте оценку и напишите отзыв'); return; }
    await supabaseClient.from('reviews').insert([{ user_id: currentUser.id, tour_id: id, rating: selectedRating, text }]);
    showToast('Отзыв добавлен ⭐');
    document.getElementById('reviewText').value = '';
    selectedRating = 0;
    loadReviews(id);
}

async function loadReviews(tourId) {
    const container = document.getElementById('reviewsList');
    if (!container) return;

    // Сначала получаем отзывы
    const { data: reviews, error } = await supabaseClient
        .from('reviews')
        .select('*')
        .eq('tour_id', tourId)
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Ошибка загрузки отзывов:', error);
        return;
    }

    if (!reviews || reviews.length === 0) {
        container.innerHTML = '<p style="color:var(--gray-500);text-align:center;padding:20px;">Пока нет отзывов</p>';
        return;
    }

    // Получаем ID авторов
    const userIds = [...new Set(reviews.map(r => r.user_id))];

    // Загружаем профили
    const { data: profiles } = await supabaseClient
        .from('profiles')
        .select('id, full_name')
        .in('id', userIds);

    // Создаём карту имён
    const profileMap = {};
    if (profiles) {
        profiles.forEach(p => {
            profileMap[p.id] = p.full_name || 'Аноним';
        });
    }

    // Рендерим
    container.innerHTML = reviews.map(r => `
        <div class="review-card">
            <div class="review-card-header">
                <span class="review-card-author">${profileMap[r.user_id] || 'Аноним'}</span>
                <span class="review-card-stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
            </div>
            <p class="review-card-text">${r.text}</p>
        </div>
    `).join('');
}

// ===== БРОНИРОВАНИЯ В ПРОФИЛЕ =====
async function loadBookings() {
    if (!currentUser) return;
    
    const { data, error } = await supabaseClient
        .from('bookings')
        .select('*, tours(title, location, days)')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false });

    const tbody = document.getElementById('bookingsBody');
    if (!tbody) return;

    if (error) {
        console.error('Ошибка загрузки бронирований:', error);
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--red);">Ошибка загрузки</td></tr>';
        return;
    }

    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:40px;color:var(--gray-500);">Бронирований пока нет</td></tr>';
        return;
    }

    tbody.innerHTML = data.map(b => `
        <tr>
            <td>#${b.id}</td>
            <td>${b.tours?.title || 'Тур удалён'}</td>
            <td>${b.people} чел.</td>
            <td>${b.total_price.toLocaleString()} ₽</td>
            <td><span class="badge-status ${b.status}">${b.status === 'pending' ? 'Ожидает' : 'Подтверждён'}</span></td>
            <td><button onclick="downloadPDF(${b.id})" class="btn btn-outline" style="padding:6px 12px;font-size:12px;">📄 PDF</button></td>
        </tr>
    `).join('');
}

// ===== ПОМОЩНИКИ =====
function showFormError(msg) {
    const el = document.getElementById('formError');
    if (el) { el.textContent = msg; el.classList.add('visible'); }
}

function showToast(msg) {
    document.querySelector('.toast')?.remove();
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3000);
}

function initBurger() {
    document.querySelector('.burger')?.addEventListener('click', function() {
        this.classList.toggle('active');
        document.querySelector('.nav-links').classList.toggle('active');
    });
}

// ===== ЗАПУСК =====
document.addEventListener('DOMContentLoaded', () => {
    checkSession();
    initBurger();
    initTheme();
    loadTours();
    loadToursWithFilters();
    loadTourDetail();
    loadBookings();
    document.getElementById('bookingPeople')?.addEventListener('input', updateBookingTotal);

    document.getElementById('regForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        register(
            document.getElementById('name').value,
            document.getElementById('email').value,
            document.getElementById('password').value
        );
    });

    document.getElementById('loginForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        login(
            document.getElementById('email').value,
            document.getElementById('password').value
        );
    });
});

// ===== ИЗБРАННОЕ =====
async function loadFavorites() {
    const grid = document.getElementById('favoritesGrid');
    if (!grid) return;

    if (!currentUser) {
        grid.innerHTML = `
            <p style="text-align:center;grid-column:1/-1;padding:60px;color:var(--gray-500);">
                🔒 Войдите, чтобы увидеть избранное<br>
                <a href="login.html" class="btn btn-primary" style="margin-top:16px;">Войти</a>
            </p>`;
        return;
    }

    const { data: favs, error } = await supabaseClient
        .from('favorites')
        .select('tour_id')
        .eq('user_id', currentUser.id);

    if (error) {
        grid.innerHTML = '<p style="text-align:center;grid-column:1/-1;padding:40px;">Ошибка загрузки</p>';
        return;
    }

    if (!favs || favs.length === 0) {
        grid.innerHTML = `
            <p style="text-align:center;grid-column:1/-1;padding:60px;color:var(--gray-500);">
                💔 В избранном пока пусто<br>
                <a href="tours.html" class="btn btn-primary" style="margin-top:16px;">Смотреть туры</a>
            </p>`;
        return;
    }

    const tourIds = favs.map(f => f.tour_id);
    const { data: tours } = await supabaseClient
        .from('tours')
        .select('*')
        .in('id', tourIds);

    if (!tours || tours.length === 0) {
        grid.innerHTML = '<p style="text-align:center;grid-column:1/-1;padding:40px;">Туры не найдены</p>';
        return;
    }

    grid.innerHTML = tours.map(t => `
        <div class="tour-card" onclick="location.href='tour-detail.html?id=${t.id}'">
            <div class="tour-card-img" style="${t.image_url ? `background-image:url(${t.image_url});background-size:cover;background-position:center;` : 'background:linear-gradient(135deg,#FFF1EB,#FFE0D5);'}">
                ${!t.image_url ? t.image_emoji : ''}
                <button class="tour-card-favorite" onclick="event.stopPropagation(); removeFavorite(${t.id})">❤️</button>
            </div>
            ${t.badge ? `<span class="tour-card-badge">${t.badge}</span>` : ''}
            <div class="tour-card-body">
                <div class="tour-card-location">📍 ${t.location}, ${t.country}</div>
                <h3>${t.title}</h3>
                <div class="tour-card-info">
                    <span>⭐ ${t.rating}</span>
                    <span>⏱ ${t.days} дней</span>
                </div>
                <div class="tour-card-footer">
                    <span class="tour-price">от ${t.price.toLocaleString()} ₽ <small>/чел</small></span>
                    <span class="btn btn-primary">Подробнее</span>
                </div>
            </div>
        </div>
    `).join('');
}

async function removeFavorite(tourId) {
    await supabaseClient
        .from('favorites')
        .delete()
        .eq('user_id', currentUser.id)
        .eq('tour_id', tourId);
    
    showToast('Удалено из избранного');
    loadFavorites();
}

// ===== ХРАНИЛИЩЕ ТУРОВ ДЛЯ ФИЛЬТРОВ =====
let allTours = [];

async function loadToursWithFilters() {
    const { data } = await supabaseClient.from('tours').select('*').order('id');
    allTours = data || [];
    
    // Заполняем фильтр стран
    const countries = [...new Set(allTours.map(t => t.country))];
    const countrySelect = document.getElementById('filterCountry');
    if (countrySelect) {
        countrySelect.innerHTML = '<option value="">Все страны</option>' +
            countries.map(c => `<option value="${c}">${c}</option>`).join('');
    }
    
    renderFilteredTours();
}

function filterTours() {
    renderFilteredTours();
}

function renderFilteredTours() {
    const grid = document.getElementById('toursGrid');
    if (!grid) return;

    const search = (document.getElementById('searchInput')?.value || '').toLowerCase();
    const country = document.getElementById('filterCountry')?.value || '';
    const priceRange = document.getElementById('filterPrice')?.value || '';
    const daysRange = document.getElementById('filterDays')?.value || '';
    const sort = document.getElementById('sortBy')?.value || 'default';

    let filtered = [...allTours];

    // Поиск
    if (search) {
        filtered = filtered.filter(t => 
            t.title.toLowerCase().includes(search) ||
            t.location.toLowerCase().includes(search) ||
            t.country.toLowerCase().includes(search)
        );
    }

    // Страна
    if (country) {
        filtered = filtered.filter(t => t.country === country);
    }

    // Цена
    if (priceRange) {
        const [min, max] = priceRange.split('-').map(Number);
        filtered = filtered.filter(t => t.price >= min && t.price <= max);
    }

    // Длительность
    if (daysRange) {
        const [min, max] = daysRange.split('-').map(Number);
        filtered = filtered.filter(t => t.days >= min && t.days <= max);
    }

    // Сортировка
    if (sort === 'price_asc') filtered.sort((a, b) => a.price - b.price);
    if (sort === 'price_desc') filtered.sort((a, b) => b.price - a.price);
    if (sort === 'days_asc') filtered.sort((a, b) => a.days - b.days);
    if (sort === 'days_desc') filtered.sort((a, b) => b.days - a.days);

    if (!filtered.length) {
        grid.innerHTML = '<p style="text-align:center;grid-column:1/-1;padding:40px;color:var(--gray-500);">Ничего не найдено</p>';
        return;
    }

    grid.innerHTML = filtered.map(t => `
        <div class="tour-card" onclick="location.href='tour-detail.html?id=${t.id}'">
            <div class="tour-card-img" style="${t.image_url ? `background-image:url(${t.image_url});background-size:cover;` : 'background:linear-gradient(135deg,#FFF1EB,#FFE0D5);'}">
                ${!t.image_url ? t.image_emoji : ''}
            </div>
            ${t.badge ? `<span class="tour-card-badge">${t.badge}</span>` : ''}
            <div class="tour-card-body">
                <div class="tour-card-location">📍 ${t.location}, ${t.country}</div>
                <h3>${t.title}</h3>
                <div class="tour-card-info">
                    <span>⭐ ${t.rating}</span>
                    <span>⏱ ${t.days} дней</span>
                </div>
                <div class="tour-card-footer">
                    <span class="tour-price">от ${t.price.toLocaleString()} ₽ <small>/чел</small></span>
                    <span class="btn btn-primary">Подробнее</span>
                </div>
            </div>
        </div>
    `).join('');
}

// ===== ТЁМНАЯ ТЕМА =====
function initTheme() {
    const saved = localStorage.getItem('theme');
    if (saved === 'dark') {
        document.body.classList.add('dark');
    }
}

function toggleTheme() {
    document.body.classList.toggle('dark');
    const isDark = document.body.classList.contains('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
}

// ===== PDF ПОДТВЕРЖДЕНИЕ =====
async function downloadPDF(bookingId) {
    const { data: booking } = await supabaseClient
        .from('bookings')
        .select('*, tours(title, location, days, price)')
        .eq('id', bookingId)
        .single();

    if (!booking) return;

    const { data: profile } = await supabaseClient
        .from('profiles')
        .select('full_name, email, phone')
        .eq('id', currentUser.id)
        .single();

    const html = `<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">
    <title>Бронь №${booking.id} · Wanderlust</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; padding: 40px; color: #2c2c2c; }
        .header { text-align: center; margin-bottom: 30px; }
        .header h1 { color: #FF6B35; font-size: 24px; margin-bottom: 4px; }
        .header p { color: #888; font-size: 14px; }
        .line { border-top: 1px solid #e0e0e0; margin: 20px 0; }
        h3 { color: #FF6B35; font-size: 15px; margin-bottom: 10px; }
        table { width: 100%; border-collapse: collapse; }
        td { padding: 8px 0; vertical-align: top; }
        .label { color: #888; width: 220px; font-size: 13px; }
        .value { font-weight: 500; }
        .total { font-size: 16px; font-weight: 700; color: #FF6B35; }
        .footer { margin-top: 40px; font-size: 11px; color: #aaa; text-align: center; line-height: 1.6; }
    </style>
</head>
<body>
    <div class="header">
        <h1>WANDERLUST TRAVEL</h1>
        <p>Подтверждение бронирования</p>
    </div>

    <div class="line"></div>

    <table>
        <tr><td class="label">Бронь №</td><td class="value">${booking.id}</td></tr>
        <tr><td class="label">Дата бронирования</td><td>${new Date(booking.created_at).toLocaleDateString('ru-RU', {day:'numeric', month:'long', year:'numeric'})}</td></tr>
        <tr><td class="label">Статус</td><td style="color:${booking.status === 'pending' ? '#FF6B35' : '#2ECC71'}; font-weight:600;">${booking.status === 'pending' ? 'Ожидает подтверждения' : 'Подтверждён'}</td></tr>
    </table>

    <div class="line"></div>

    <h3>Тур</h3>
    <table>
        <tr><td class="label">Название</td><td class="value">${booking.tours?.title || '—'}</td></tr>
        <tr><td class="label">Направление</td><td>${booking.tours?.location || '—'}</td></tr>
        <tr><td class="label">Длительность</td><td>${booking.tours?.days || '—'} дней</td></tr>
        <tr><td class="label">Стоимость</td><td>от ${(booking.tours?.price || 0).toLocaleString('ru-RU')} ₽/чел</td></tr>
    </table>

    <div class="line"></div>

    <h3>Детали бронирования</h3>
    <table>
        <tr><td class="label">Имя</td><td>${profile?.full_name || '—'}</td></tr>
        <tr><td class="label">Email</td><td>${profile?.email || '—'}</td></tr>
        <tr><td class="label">Телефон</td><td>${booking.phone || profile?.phone || '—'}</td></tr>
        <tr><td class="label">Количество человек</td><td>${booking.people}</td></tr>
        <tr><td class="label">Общая сумма</td><td class="total">${booking.total_price.toLocaleString('ru-RU')} ₽</td></tr>
    </table>

    <div class="line"></div>

    <div class="footer">
        <strong>Wanderlust Travel</strong><br>
        Москва, ул. Арбат, 10 &nbsp;|&nbsp; +7 (495) 123-45-67 &nbsp;|&nbsp; hello@wanderlust.ru<br>
        Спасибо, что выбрали нас! Хорошего путешествия! ✈️
    </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const printWindow = window.open(url, '_blank');
    
    printWindow.onload = () => {
        printWindow.print();
    };
    
    showToast('Документ открыт для печати 📄');
}