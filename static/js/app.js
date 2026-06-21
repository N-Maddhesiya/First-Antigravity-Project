/**
 * BigQuery Release Notes Explorer
 * Frontend Application Logic
 */

document.addEventListener('DOMContentLoaded', () => {
    // State Management
    let state = {
        feedTitle: 'BigQuery Release Notes',
        lastUpdated: '',
        entries: [],       // Raw entries from API
        flatItems: [],     // Flattened items (each card represents one release note bullet)
        filters: {
            search: '',
            category: 'all',
            timeframe: 'all' // 'all', '30', '90', '365'
        },
        viewMode: 'timeline', // 'timeline' (flat) or 'grouped' (grouped by date)
        theme: 'dark'
    };

    // DOM Elements
    const elements = {
        themeToggleBtn: document.getElementById('theme-toggle-btn'),
        searchInput: document.getElementById('search-input'),
        searchClearBtn: document.getElementById('search-clear-btn'),
        refreshFeedBtn: document.getElementById('refresh-feed-btn'),
        lastSyncTime: document.getElementById('last-sync-time'),
        statusDot: document.getElementById('status-dot'),
        statusText: document.getElementById('status-text'),
        
        feedTitleHeader: document.getElementById('feed-title'),
        summaryBadgeCount: document.getElementById('summary-badge-count'),
        notesListTarget: document.getElementById('notes-list-target'),
        
        loadingState: document.getElementById('loading-state'),
        errorState: document.getElementById('error-state'),
        errorMessageText: document.getElementById('error-message-text'),
        errorRetryBtn: document.getElementById('error-retry-btn'),
        emptyState: document.getElementById('empty-state'),
        emptyClearBtn: document.getElementById('empty-clear-btn'),
        
        // Views
        btnViewTimeline: document.getElementById('btn-view-timeline'),
        btnViewGrouped: document.getElementById('btn-view-grouped'),
        
        // Counters in sidebar
        countAll: document.getElementById('count-all'),
        countFeature: document.getElementById('count-feature'),
        countChange: document.getElementById('count-change'),
        countAnnouncement: document.getElementById('count-announcement'),
        countIssue: document.getElementById('count-issue'),
        countBreaking: document.getElementById('count-breaking'),
        
        // Counters in Dashboard Cards
        statCountFeature: document.getElementById('stat-count-feature'),
        statCountChange: document.getElementById('stat-count-change'),
        statCountAnnouncement: document.getElementById('stat-count-announcement'),
        statCountCritical: document.getElementById('stat-count-critical'),
        
        // Filters
        categoryFiltersContainer: document.getElementById('category-filters-container'),
        dateFiltersContainer: document.getElementById('date-filters-container'),
        activeFiltersBar: document.getElementById('active-filters-bar'),
        activeFiltersList: document.getElementById('active-filters-list'),
        clearAllFiltersBtn: document.getElementById('clear-all-filters-btn'),
        
        // Notification
        toast: document.getElementById('toast-notification'),
        toastMessage: document.getElementById('toast-message')
    };

    // Category Styling Configurations (Matching CSS variables)
    const categoryConfigs = {
        'Feature': { label: 'Feature', dotColor: 'var(--color-feature)', bg: 'rgba(16, 185, 129, 0.1)', color: 'var(--color-feature)' },
        'Change': { label: 'Change', dotColor: 'var(--color-change)', bg: 'rgba(139, 92, 246, 0.1)', color: 'var(--color-change)' },
        'Announcement': { label: 'Announcement', dotColor: 'var(--color-announcement)', bg: 'rgba(14, 165, 233, 0.1)', color: 'var(--color-announcement)' },
        'Issue': { label: 'Issue', dotColor: 'var(--color-issue)', bg: 'rgba(245, 158, 11, 0.1)', color: 'var(--color-issue)' },
        'Breaking': { label: 'Breaking', dotColor: 'var(--color-breaking)', bg: 'rgba(239, 68, 68, 0.1)', color: 'var(--color-breaking)' },
        'General': { label: 'General', dotColor: 'var(--color-general)', bg: 'rgba(100, 116, 139, 0.1)', color: 'var(--color-general)' }
    };

    // ==========================================================================
    // Init Application
    // ==========================================================================
    initTheme();
    loadReleaseNotes();
    setupEventListeners();

    // ==========================================================================
    // Event Listeners Setup
    // ==========================================================================
    function setupEventListeners() {
        // Theme Toggle
        elements.themeToggleBtn.addEventListener('click', toggleTheme);

        // Search Input
        elements.searchInput.addEventListener('input', (e) => {
            state.filters.search = e.target.value.trim();
            elements.searchClearBtn.style.display = state.filters.search ? 'flex' : 'none';
            render();
        });

        // Clear Search Action
        elements.searchClearBtn.addEventListener('click', () => {
            elements.searchInput.value = '';
            state.filters.search = '';
            elements.searchClearBtn.style.display = 'none';
            render();
        });

        // Category Badges Filters (Sidebar)
        elements.categoryFiltersContainer.addEventListener('click', (e) => {
            const btn = e.target.closest('.filter-badge');
            if (!btn) return;
            
            // Remove active from all badges
            elements.categoryFiltersContainer.querySelectorAll('.filter-badge').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            state.filters.category = btn.getAttribute('data-category');
            render();
        });

        // Date Range Filters (Sidebar)
        elements.dateFiltersContainer.addEventListener('click', (e) => {
            const btn = e.target.closest('.filter-date-btn');
            if (!btn) return;
            
            elements.dateFiltersContainer.querySelectorAll('.filter-date-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            state.filters.timeframe = btn.getAttribute('data-range');
            render();
        });

        // View Mode Switcher
        elements.btnViewTimeline.addEventListener('click', () => {
            elements.btnViewTimeline.classList.add('active');
            elements.btnViewGrouped.classList.remove('active');
            state.viewMode = 'timeline';
            render();
        });

        elements.btnViewGrouped.addEventListener('click', () => {
            elements.btnViewGrouped.classList.add('active');
            elements.btnViewTimeline.classList.remove('active');
            state.viewMode = 'grouped';
            render();
        });

        // Sync Refresh
        elements.refreshFeedBtn.addEventListener('click', forceRefreshNotes);
        elements.errorRetryBtn.addEventListener('click', loadReleaseNotes);
        
        // Reset Search/Filters Empty State button
        elements.emptyClearBtn.addEventListener('click', clearAllFilters);
        elements.clearAllFiltersBtn.addEventListener('click', clearAllFilters);
    }

    // ==========================================================================
    // Data Fetching & Syncing
    // ==========================================================================
    async function loadReleaseNotes() {
        showLoadingState();
        try {
            updateStatus('Syncing...', 'syncing');
            const response = await fetch('/api/release-notes');
            if (!response.ok) throw new Error('API server returned error status');
            
            const payload = await response.json();
            processFeedData(payload.data);
            
            updateStatus('Connected', 'online');
            
            // Show toast if fallback
            if (payload.source === 'expired_cache_fallback') {
                showToast('Using cached notes (offline feed mode).');
            }
            
            // Sync time label
            const syncTime = payload.fetched_at || payload.cached_at;
            if (syncTime) {
                const date = new Date(syncTime);
                elements.lastSyncTime.textContent = `Last synced: ${date.toLocaleTimeString()}`;
            }
            
        } catch (error) {
            console.error('Error loading notes:', error);
            updateStatus('Offline', 'error');
            showErrorState(error.message);
        }
    }

    async function forceRefreshNotes() {
        elements.refreshFeedBtn.classList.add('spinning');
        updateStatus('Refreshing live feed...', 'syncing');
        
        try {
            const response = await fetch('/api/refresh', { method: 'POST' });
            if (!response.ok) throw new Error('Refresh request failed');
            
            const payload = await response.json();
            processFeedData(payload.data);
            
            const date = new Date(payload.fetched_at);
            elements.lastSyncTime.textContent = `Last synced: ${date.toLocaleTimeString()}`;
            
            updateStatus('Connected', 'online');
            showToast('Release notes synced successfully!');
        } catch (error) {
            console.error('Refresh failed:', error);
            updateStatus('Offline', 'error');
            showToast('Failed to connect to BigQuery feed.');
        } finally {
            elements.refreshFeedBtn.classList.remove('spinning');
        }
    }

    function processFeedData(feedData) {
        state.feedTitle = feedData.title || 'BigQuery Release Notes';
        state.lastUpdated = feedData.updated || '';
        state.entries = feedData.entries || [];
        
        // Flatten entries to item-level
        state.flatItems = [];
        state.entries.forEach(entry => {
            // Parse entry.updated ISO date
            const parsedDate = new Date(entry.updated);
            
            entry.items.forEach((item, index) => {
                state.flatItems.push({
                    id: `${entry.id}-${index}`,
                    entryTitle: entry.title, // typically the date text (June 17, 2026)
                    entryUpdated: entry.updated, // ISO string
                    dateObject: parsedDate,
                    type: item.type || 'General',
                    html: item.html || ''
                });
            });
        });

        // Recalculate original database numbers (total counts in system)
        calculateGlobalCounts();
        
        render();
    }

    // ==========================================================================
    // Filtering Logic
    // ==========================================================================
    function getFilteredItems() {
        return state.flatItems.filter(item => {
            // 1. Category Filter
            if (state.filters.category !== 'all') {
                if (item.type.toLowerCase() !== state.filters.category.toLowerCase()) {
                    return false;
                }
            }
            
            // 2. Timeframe Filter
            if (state.filters.timeframe !== 'all') {
                const now = new Date("2026-06-21T17:00:41"); // Anchor relative to current local time in instructions
                const diffTime = Math.abs(now - item.dateObject);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                
                const rangeDays = parseInt(state.filters.timeframe);
                if (rangeDays === 365) {
                    // Check if it's the current year 2026
                    if (item.dateObject.getFullYear() !== now.getFullYear()) {
                        return false;
                    }
                } else if (diffDays > rangeDays) {
                    return false;
                }
            }
            
            // 3. Search Filter
            if (state.filters.search) {
                const searchLower = state.filters.search.toLowerCase();
                const textContent = stripHtml(item.html).toLowerCase();
                const typeLower = item.type.toLowerCase();
                const dateLower = item.entryTitle.toLowerCase();
                
                if (!textContent.includes(searchLower) && 
                    !typeLower.includes(searchLower) && 
                    !dateLower.includes(searchLower)) {
                    return false;
                }
            }
            
            return true;
        });
    }

    // ==========================================================================
    // View Rendering & Template Injection
    // ==========================================================================
    function render() {
        elements.feedTitleHeader.textContent = state.feedTitle;
        const filteredItems = getFilteredItems();
        
        // Hide loader & error
        elements.loadingState.style.display = 'none';
        elements.errorState.style.display = 'none';
        
        // Show empty state if no matches
        if (filteredItems.length === 0) {
            elements.emptyState.style.display = 'flex';
            elements.notesListTarget.style.display = 'none';
            elements.summaryBadgeCount.textContent = '0 items found';
            updateActiveFiltersBar();
            return;
        }
        
        elements.emptyState.style.display = 'none';
        elements.notesListTarget.style.display = 'flex';
        elements.summaryBadgeCount.textContent = `${filteredItems.length} item${filteredItems.length !== 1 ? 's' : ''} matched`;
        
        updateActiveFiltersBar();
        
        if (state.viewMode === 'timeline') {
            renderTimeline(filteredItems);
        } else {
            renderGrouped(filteredItems);
        }
    }

    // View 1: Timeline Mode (Flat list of release items)
    function renderTimeline(items) {
        elements.notesListTarget.innerHTML = '';
        
        items.forEach(item => {
            const card = createReleaseCard(item);
            elements.notesListTarget.appendChild(card);
        });
    }

    // View 2: Grouped Mode (Re-grouped by release dates)
    function renderGrouped(items) {
        elements.notesListTarget.innerHTML = '';
        
        // Group by Date string
        const grouped = {};
        items.forEach(item => {
            const dateStr = item.entryTitle;
            if (!grouped[dateStr]) {
                grouped[dateStr] = {
                    dateStr: dateStr,
                    isoDate: item.entryUpdated,
                    items: []
                };
            }
            grouped[dateStr].items.push(item);
        });
        
        // Render Group headers and cards
        Object.keys(grouped).forEach(dateStr => {
            const group = grouped[dateStr];
            
            // Create Section Wrapper
            const section = document.createElement('section');
            section.className = 'date-group-section';
            
            // Section Header
            const header = document.createElement('div');
            header.className = 'date-group-header';
            header.innerHTML = `
                <svg class="date-group-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
                <h3 class="date-group-title">${group.dateStr}</h3>
                <span class="date-group-count">${group.items.length} update${group.items.length !== 1 ? 's' : ''}</span>
            `;
            section.appendChild(header);
            
            // Section Cards List
            const list = document.createElement('div');
            list.className = 'notes-list';
            
            group.items.forEach(item => {
                const card = createReleaseCard(item, true); // omit date inside card in grouped view
                list.appendChild(card);
            });
            
            section.appendChild(list);
            elements.notesListTarget.appendChild(section);
        });
    }

    // Create a Single Release Card element
    function createReleaseCard(item, omitDate = false) {
        const card = document.createElement('div');
        card.className = 'release-card';
        card.id = `card-${item.id}`;
        
        const config = categoryConfigs[item.type] || categoryConfigs['General'];
        card.style.setProperty('--type-color', config.color);
        card.style.setProperty('--type-bg', config.bg);
        
        // Format date string for display (e.g. Wednesday, June 17, 2026)
        let dateHtml = '';
        if (!omitDate) {
            const dateStr = formatDateString(item.entryUpdated);
            dateHtml = `
                <div class="card-date" title="${item.entryUpdated}">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                        <line x1="16" y1="2" x2="16" y2="6"></line>
                        <line x1="8" y1="2" x2="8" y2="6"></line>
                        <line x1="3" y1="10" x2="21" y2="10"></line>
                    </svg>
                    <span>${dateStr}</span>
                </div>
            `;
        }
        
        // Action buttons
        const rawFeedUrl = 'https://docs.cloud.google.com/feeds/bigquery-release-notes.xml';
        
        card.innerHTML = `
            <div class="release-card-header">
                <div class="card-meta-left">
                    <span class="type-badge">
                        <span class="badge-dot-indicator"></span>
                        ${config.label}
                    </span>
                    ${dateHtml}
                </div>
                <div class="card-actions">
                    <button class="card-action-btn share-btn" title="Copy link to this item" data-id="${item.id}">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                        </svg>
                    </button>
                    <button class="card-action-btn tweet-btn" title="Share on Twitter / X" data-id="${item.id}">
                        <svg viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                    </button>
                    <a href="${rawFeedUrl}" target="_blank" class="card-action-btn source-btn" title="View XML source feed" style="display: flex; align-items: center; justify-content: center; text-decoration: none; border-bottom: none;">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" style="margin: 0; padding: 0;">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                            <polyline points="14 2 14 8 20 8"></polyline>
                            <line x1="16" y1="13" x2="8" y2="13"></line>
                            <line x1="16" y1="17" x2="8" y2="17"></line>
                            <polyline points="10 9 9 9 8 9"></polyline>
                        </svg>
                    </a>
                </div>
            </div>
            <div class="release-card-body">
                ${item.html}
            </div>
        `;
        
        // Highlight search queries within elements
        if (state.filters.search) {
            const bodyContainer = card.querySelector('.release-card-body');
            highlightSearchQuery(bodyContainer, state.filters.search);
        }
        
        // Handle share click event
        card.querySelector('.share-btn').addEventListener('click', (e) => {
            const id = e.currentTarget.getAttribute('data-id');
            copyCardLink(id);
        });
        
        // Handle tweet click event
        card.querySelector('.tweet-btn').addEventListener('click', () => {
            tweetUpdate(item);
        });
        
        return card;
    }

    // ==========================================================================
    // Sidebar Counters and Dashboard Metrics
    // ==========================================================================
    function calculateGlobalCounts() {
        // Compute stats based on flat items
        const counts = {
            all: state.flatItems.length,
            feature: 0,
            change: 0,
            announcement: 0,
            issue: 0,
            breaking: 0
        };
        
        state.flatItems.forEach(item => {
            const type = item.type.toLowerCase();
            if (counts.hasOwnProperty(type)) {
                counts[type]++;
            } else if (type === 'breaking') {
                counts.breaking++;
            } else if (type === 'issue') {
                counts.issue++;
            }
        });
        
        // Update Sidebar Badge Counts
        elements.countAll.textContent = counts.all;
        elements.countFeature.textContent = counts.feature;
        elements.countChange.textContent = counts.change;
        elements.countAnnouncement.textContent = counts.announcement;
        elements.countIssue.textContent = counts.issue;
        elements.countBreaking.textContent = counts.breaking;
        
        // Update Dashboard Statistics Cards
        elements.statCountFeature.textContent = counts.feature;
        elements.statCountChange.textContent = counts.change;
        elements.statCountAnnouncement.textContent = counts.announcement;
        elements.statCountCritical.textContent = counts.issue + counts.breaking;
    }

    // Active Filters Info Row
    function updateActiveFiltersBar() {
        elements.activeFiltersList.innerHTML = '';
        let hasActiveFilters = false;
        
        // Search filter pill
        if (state.filters.search) {
            createFilterPill(`Search: "${state.filters.search}"`, () => {
                elements.searchInput.value = '';
                state.filters.search = '';
                elements.searchClearBtn.style.display = 'none';
                render();
            });
            hasActiveFilters = true;
        }
        
        // Category filter pill
        if (state.filters.category !== 'all') {
            createFilterPill(`Type: ${state.filters.category}`, () => {
                elements.categoryFiltersContainer.querySelector('[data-category="all"]').click();
            });
            hasActiveFilters = true;
        }
        
        // Date range filter pill
        if (state.filters.timeframe !== 'all') {
            const labelMap = { '30': 'Last 30 Days', '90': 'Last 90 Days', '365': 'This Year' };
            createFilterPill(`Timeframe: ${labelMap[state.filters.timeframe]}`, () => {
                elements.dateFiltersContainer.querySelector('[data-range="all"]').click();
            });
            hasActiveFilters = true;
        }
        
        // Show/hide bar
        elements.activeFiltersBar.style.display = hasActiveFilters ? 'flex' : 'none';
    }

    function createFilterPill(text, onRemove) {
        const pill = document.createElement('div');
        pill.className = 'filter-pill';
        pill.innerHTML = `
            <span>${text}</span>
            <button class="filter-pill-remove" aria-label="Remove filter">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
        `;
        pill.querySelector('.filter-pill-remove').addEventListener('click', onRemove);
        elements.activeFiltersList.appendChild(pill);
    }

    function clearAllFilters() {
        // Reset Search
        elements.searchInput.value = '';
        state.filters.search = '';
        elements.searchClearBtn.style.display = 'none';
        
        // Reset Category
        elements.categoryFiltersContainer.querySelectorAll('.filter-badge').forEach(b => b.classList.remove('active'));
        elements.categoryFiltersContainer.querySelector('[data-category="all"]').classList.add('active');
        state.filters.category = 'all';
        
        // Reset Timeframe
        elements.dateFiltersContainer.querySelectorAll('.filter-date-btn').forEach(b => b.classList.remove('active'));
        elements.dateFiltersContainer.querySelector('[data-range="all"]').classList.add('active');
        state.filters.timeframe = 'all';
        
        render();
    }

    // ==========================================================================
    // UI Helpers & Styling functions
    // ==========================================================================
    function showLoadingState() {
        elements.loadingState.style.display = 'block';
        elements.errorState.style.display = 'none';
        elements.emptyState.style.display = 'none';
        elements.notesListTarget.style.display = 'none';
        elements.summaryBadgeCount.textContent = 'Syncing...';
    }

    function showErrorState(message) {
        elements.loadingState.style.display = 'none';
        elements.errorState.style.display = 'flex';
        elements.emptyState.style.display = 'none';
        elements.notesListTarget.style.display = 'none';
        elements.errorMessageText.textContent = message || 'We had trouble parsing the RSS feed from Google Cloud.';
        elements.summaryBadgeCount.textContent = 'Sync Failed';
    }

    function updateStatus(text, dotClass) {
        elements.statusText.textContent = text;
        elements.statusDot.className = `status-dot status-${dotClass}`;
    }

    // Date formatter helper (converts "2026-06-17T00:00:00-07:00" to "Wednesday, June 17, 2026")
    function formatDateString(isoString) {
        if (!isoString) return '';
        try {
            const date = new Date(isoString);
            return date.toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } catch (e) {
            return isoString;
        }
    }

    // Safe HTML text stripper for search matches
    function stripHtml(html) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        return doc.body.textContent || "";
    }

    // Safe escaping helper for regex matches
    function escapeRegExp(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    // HTML Traversal highlighting
    function highlightSearchQuery(element, query) {
        if (!query) return;
        const regex = new RegExp(`(${escapeRegExp(query)})`, 'gi');
        
        function traverse(node) {
            if (node.nodeType === Node.TEXT_NODE) {
                const text = node.nodeValue;
                if (regex.test(text)) {
                    const span = document.createElement('span');
                    span.innerHTML = text.replace(regex, '<span class="highlight-text">$1</span>');
                    node.parentNode.replaceChild(span, node);
                }
            } else if (node.nodeType === Node.ELEMENT_NODE && node.tagName !== 'CODE' && node.tagName !== 'A' && node.tagName !== 'PRE') {
                const children = Array.from(node.childNodes);
                children.forEach(traverse);
            }
        }
        traverse(element);
    }

    // Sharing Clipboard functionality
    function copyCardLink(itemId) {
        const cardUrl = `${window.location.origin}${window.location.pathname}#card-${itemId}`;
        navigator.clipboard.writeText(cardUrl).then(() => {
            showToast('Direct link copied to clipboard!');
            
            // Highlight target card temporarily
            const card = document.getElementById(`card-${itemId}`);
            if (card) {
                card.style.transform = 'scale(1.01) translateX(2px)';
                setTimeout(() => {
                    card.style.transform = '';
                }, 1000);
            }
        }).catch(err => {
            console.error('Could not copy link:', err);
            showToast('Unable to copy link.');
        });
    }

    // Tweet Update functionality
    function tweetUpdate(item) {
        const dateStr = item.entryTitle;
        const typeStr = item.type;
        const textContent = stripHtml(item.html);
        
        // Limit text length to prevent breaking Twitter limit (280 characters total)
        const maxSnippetLen = 140;
        let snippet = textContent;
        if (snippet.length > maxSnippetLen) {
            snippet = snippet.substring(0, maxSnippetLen) + '...';
        }
        
        const tweetText = `BigQuery Release (${dateStr}) [${typeStr}]:\n"${snippet}"`;
        const cardUrl = `${window.location.origin}${window.location.pathname}#card-${item.id}`;
        
        const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}&url=${encodeURIComponent(cardUrl)}&hashtags=BigQuery,GoogleCloud`;
        
        window.open(tweetUrl, '_blank', 'width=550,height=420,toolbar=0,status=0,resizable=1');
    }

    function showToast(message) {
        elements.toastMessage.textContent = message;
        elements.toast.classList.add('show');
        setTimeout(() => {
            elements.toast.classList.remove('show');
        }, 3000);
    }

    // ==========================================================================
    // Light / Dark Theme Management
    // ==========================================================================
    function initTheme() {
        const savedTheme = localStorage.getItem('bq-theme') || 'dark';
        setTheme(savedTheme);
    }

    function setTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        state.theme = theme;
        localStorage.setItem('bq-theme', theme);
    }

    function toggleTheme() {
        const nextTheme = state.theme === 'dark' ? 'light' : 'dark';
        setTheme(nextTheme);
        showToast(`Switched to ${nextTheme === 'dark' ? 'Dark' : 'Light'} Mode`);
    }
});
