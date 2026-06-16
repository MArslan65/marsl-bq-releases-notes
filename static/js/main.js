// App State
let state = {
    rawEntries: [],
    parsedUpdates: [],
    filters: {
        search: '',
        type: 'all'
    },
    bookmarks: JSON.parse(localStorage.getItem('bq_bookmarks') || '[]'),
    loading: false
};

// DOM Elements
const elements = {
    refreshBtn: document.getElementById('refreshBtn'),
    refreshIcon: document.getElementById('refreshIcon'),
    statusDot: document.getElementById('statusDot'),
    statusText: document.getElementById('statusText'),
    sourceBadge: document.getElementById('sourceBadge'),
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    filterTags: document.querySelectorAll('.filter-tag'),
    timelineContainer: document.getElementById('timelineContainer'),
    loadingState: document.getElementById('loadingState'),
    emptyState: document.getElementById('emptyState'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    
    // Stats Elements
    totalUpdatesCount: document.getElementById('totalUpdatesCount'),
    featuresCount: document.getElementById('featuresCount'),
    breakingCount: document.getElementById('breakingCount'),
    issuesCount: document.getElementById('issuesCount'),
    
    // Modal Elements
    shareModal: document.getElementById('shareModal'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    modalUpdateContent: document.getElementById('modalUpdateContent'),
    tweetTextArea: document.getElementById('tweetTextArea'),
    charCount: document.getElementById('charCount'),
    composerErrorMsg: document.getElementById('composerErrorMsg'),
    copyTextBtn: document.getElementById('copyTextBtn'),
    postTweetBtn: document.getElementById('postTweetBtn'),
    toastContainer: document.getElementById('toastContainer')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    fetchReleaseNotes();
});

// Setup Event Listeners
function setupEventListeners() {
    elements.refreshBtn.addEventListener('click', fetchReleaseNotes);
    
    // Search input handler
    elements.searchInput.addEventListener('input', (e) => {
        state.filters.search = e.target.value.trim().toLowerCase();
        toggleClearSearchBtn();
        renderTimeline();
    });
    
    elements.clearSearchBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        state.filters.search = '';
        toggleClearSearchBtn();
        renderTimeline();
    });
    
    // Filter tags handler
    elements.filterTags.forEach(tag => {
        tag.addEventListener('click', (e) => {
            elements.filterTags.forEach(t => t.classList.remove('active'));
            const clickedTag = e.currentTarget;
            clickedTag.classList.add('active');
            state.filters.type = clickedTag.getAttribute('data-filter');
            renderTimeline();
        });
    });
    
    // Empty state reset button
    elements.resetFiltersBtn.addEventListener('click', resetFilters);
    
    // Modal controls
    elements.closeModalBtn.addEventListener('click', closeModal);
    elements.shareModal.addEventListener('click', (e) => {
        if (e.target === elements.shareModal) closeModal();
    });
    
    // Realtime character count checker for X composer
    elements.tweetTextArea.addEventListener('input', updateCharCount);
    
    // Composer action buttons
    elements.copyTextBtn.addEventListener('click', copyTweetText);
    elements.postTweetBtn.addEventListener('click', postTweetToX);
}

// Reset Filters helper
function resetFilters() {
    elements.searchInput.value = '';
    state.filters.search = '';
    state.filters.type = 'all';
    toggleClearSearchBtn();
    
    elements.filterTags.forEach(t => {
        if (t.getAttribute('data-filter') === 'all') {
            t.classList.add('active');
        } else {
            t.classList.remove('active');
        }
    });
    
    renderTimeline();
}

// Fetch notes from Flask API
async function fetchReleaseNotes() {
    if (state.loading) return;
    
    setLoadingState(true);
    
    try {
        const response = await fetch('/api/releases');
        if (!response.ok) {
            throw new Error(`Server returned status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.status === 'success') {
            state.rawEntries = result.data;
            processReleaseEntries();
            updateSourceIndicator(result.source);
            renderTimeline();
            updateStats();
            showToast('Feed refreshed successfully!', 'success');
        } else {
            throw new Error(result.message || 'Unknown server error');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showToast(`Failed to fetch release notes: ${error.message}`, 'error');
        updateStatusError();
    } finally {
        setLoadingState(false);
    }
}

// Set loading interface states
function setLoadingState(isLoading) {
    state.loading = isLoading;
    if (isLoading) {
        elements.refreshIcon.classList.add('fa-spin');
        elements.refreshBtn.disabled = true;
        elements.loadingState.style.display = 'flex';
        elements.timelineContainer.style.display = 'none';
        elements.emptyState.style.display = 'none';
        
        elements.statusText.textContent = 'Synchronizing...';
        elements.statusDot.className = 'status-dot yellow';
    } else {
        elements.refreshIcon.classList.remove('fa-spin');
        elements.refreshBtn.disabled = false;
        elements.loadingState.style.display = 'none';
    }
}

// Update source indicator (Live vs Local Cache)
function updateSourceIndicator(source) {
    elements.statusDot.className = 'status-dot green';
    elements.statusText.textContent = 'Synchronized';
    
    if (source === 'live') {
        elements.sourceBadge.textContent = 'Live Feed';
        elements.sourceBadge.style.backgroundColor = 'rgba(16, 185, 129, 0.15)';
        elements.sourceBadge.style.color = '#34d399';
        elements.sourceBadge.style.borderColor = 'rgba(16, 185, 129, 0.3)';
    } else {
        elements.sourceBadge.textContent = 'Offline Cache';
        elements.sourceBadge.style.backgroundColor = 'rgba(245, 158, 11, 0.15)';
        elements.sourceBadge.style.color = '#fbbf24';
        elements.sourceBadge.style.borderColor = 'rgba(245, 158, 11, 0.3)';
    }
}

function updateStatusError() {
    elements.statusDot.className = 'status-dot red';
    elements.statusText.textContent = 'Sync Failed';
    elements.sourceBadge.textContent = 'Unavailable';
    elements.sourceBadge.style.backgroundColor = 'rgba(239, 68, 68, 0.15)';
    elements.sourceBadge.style.color = '#f87171';
    elements.sourceBadge.style.borderColor = 'rgba(239, 68, 68, 0.3)';
}

// Show/Hide search clear icon
function toggleClearSearchBtn() {
    if (elements.searchInput.value.length > 0) {
        elements.clearSearchBtn.style.display = 'block';
    } else {
        elements.clearSearchBtn.style.display = 'none';
    }
}

// Process entries by splitting them into individual release notes (updates)
function processReleaseEntries() {
    state.parsedUpdates = [];
    
    state.rawEntries.forEach((entry, entryIndex) => {
        const date = entry.title;
        const entryUrl = entry.link;
        const rawContent = entry.content;
        
        if (!rawContent) return;
        
        // Parse the HTML using DOMParser
        const parser = new DOMParser();
        const doc = parser.parseFromString(rawContent, 'text/html');
        
        // Google Cloud release notes typically contain <h3>Type</h3> followed by paragraphs/lists
        const children = Array.from(doc.body.childNodes);
        
        let currentType = 'Announcement'; // Default fallback type
        let currentContentNodes = [];
        let updateCount = 0;
        
        function saveCurrentUpdate() {
            if (currentContentNodes.length > 0) {
                // Generate a temp div to hold content
                const tempDiv = document.createElement('div');
                currentContentNodes.forEach(node => tempDiv.appendChild(node.cloneNode(true)));
                
                const htmlContent = tempDiv.innerHTML;
                const textContent = tempDiv.textContent.trim();
                
                // Construct clean update ID
                const normalizedType = currentType.toLowerCase();
                const uniqueId = `up-${entryIndex}-${updateCount}-${normalizedType}`;
                
                state.parsedUpdates.push({
                    id: uniqueId,
                    date: date,
                    rawDate: entry.updated,
                    type: currentType, // Feature, Issue, Breaking, Change, Announcement
                    contentHtml: htmlContent,
                    contentText: textContent,
                    url: entryUrl
                });
                
                updateCount++;
                currentContentNodes = [];
            }
        }
        
        // Loop through DOM nodes to segment updates
        children.forEach(node => {
            if (node.nodeType === Node.ELEMENT_NODE) {
                if (node.tagName === 'H3') {
                    // Save previous segment before starting a new one
                    saveCurrentUpdate();
                    
                    // The text content of H3 is our type
                    const typeText = node.textContent.trim();
                    currentType = typeText || 'Announcement';
                } else {
                    currentContentNodes.push(node);
                }
            } else if (node.nodeType === Node.TEXT_NODE && node.textContent.trim().length > 0) {
                currentContentNodes.push(node);
            }
        });
        
        // Save the last segment
        saveCurrentUpdate();
    });
}

// Update Dashboard Statistics
function updateStats() {
    const total = state.parsedUpdates.length;
    const features = state.parsedUpdates.filter(u => u.type.toLowerCase() === 'feature').length;
    const breaking = state.parsedUpdates.filter(u => u.type.toLowerCase() === 'breaking').length;
    const issues = state.parsedUpdates.filter(u => u.type.toLowerCase() === 'issue').length;
    
    // Animate stats counting
    animateCount(elements.totalUpdatesCount, total);
    animateCount(elements.featuresCount, features);
    animateCount(elements.breakingCount, breaking);
    animateCount(elements.issuesCount, issues);
}

function animateCount(elem, target) {
    let current = 0;
    const duration = 800; // ms
    const stepTime = Math.max(Math.floor(duration / (target || 1)), 15);
    
    clearInterval(elem.counterInterval);
    
    if (target === 0) {
        elem.textContent = '0';
        return;
    }
    
    elem.counterInterval = setInterval(() => {
        current += Math.ceil(target / 15);
        if (current >= target) {
            elem.textContent = target;
            clearInterval(elem.counterInterval);
        } else {
            elem.textContent = current;
        }
    }, stepTime);
}

// Filter and render updates in timeline
function renderTimeline() {
    const container = elements.timelineContainer;
    container.innerHTML = '';
    
    // Filter updates
    const filteredUpdates = state.parsedUpdates.filter(update => {
        // Filter by Type tag
        if (state.filters.type !== 'all') {
            const filterMap = {
                'feature': 'feature',
                'change': 'change',
                'breaking': 'breaking',
                'issue': 'issue',
                'announcement': 'announcement'
            };
            if (update.type.toLowerCase() !== filterMap[state.filters.type]) {
                return false;
            }
        }
        
        // Filter by Search text
        if (state.filters.search) {
            const searchText = state.filters.search;
            const matchesSearch = 
                update.contentText.toLowerCase().includes(searchText) || 
                update.type.toLowerCase().includes(searchText) || 
                update.date.toLowerCase().includes(searchText);
            
            if (!matchesSearch) return false;
        }
        
        return true;
    });
    
    if (filteredUpdates.length === 0) {
        elements.emptyState.style.display = 'flex';
        container.style.display = 'none';
        return;
    }
    
    elements.emptyState.style.display = 'none';
    container.style.display = 'block';
    
    // Group updates by Date
    const groupedByDate = {};
    filteredUpdates.forEach(update => {
        if (!groupedByDate[update.date]) {
            groupedByDate[update.date] = [];
        }
        groupedByDate[update.date].push(update);
    });
    
    // Render timeline elements
    let groupIndex = 0;
    for (const [date, updates] of Object.entries(groupedByDate)) {
        const timelineGroup = document.createElement('div');
        timelineGroup.className = 'timeline-group';
        timelineGroup.style.animationDelay = `${groupIndex * 0.1}s`;
        
        // Date Marker
        const dateMarker = document.createElement('div');
        dateMarker.className = 'timeline-date-marker';
        dateMarker.innerHTML = `
            <div class="timeline-dot"></div>
            <div class="timeline-date-text">${date}</div>
        `;
        timelineGroup.appendChild(dateMarker);
        
        // Cards Deck
        const cardsDeck = document.createElement('div');
        cardsDeck.className = 'timeline-cards';
        
        updates.forEach(update => {
            const isBookmarked = state.bookmarks.includes(update.id);
            const card = document.createElement('div');
            card.className = 'update-card';
            card.setAttribute('data-id', update.id);
            
            // Normalize badge class
            const badgeClass = update.type.toLowerCase();
            
            card.innerHTML = `
                <div class="card-header">
                    <div class="badge-wrapper">
                        <span class="type-badge ${badgeClass}">
                            <i class="${getIconForType(update.type)}"></i> ${update.type}
                        </span>
                    </div>
                    <button class="bookmark-btn ${isBookmarked ? 'active' : ''}" onclick="toggleBookmark('${update.id}')" title="${isBookmarked ? 'Remove Bookmark' : 'Bookmark Update'}">
                        <i class="${isBookmarked ? 'fa-solid' : 'fa-regular'} fa-star"></i>
                    </button>
                </div>
                <div class="card-body">
                    ${update.contentHtml}
                </div>
                <div class="card-actions">
                    <a href="${update.url}" target="_blank" class="card-link" title="Open official notes">
                        <i class="fa-solid fa-arrow-up-right-from-square"></i> Docs
                    </a>
                    <button class="btn btn-tweet" onclick="openShareModal('${update.id}')">
                        <i class="fa-brands fa-x-twitter"></i> Tweet Update
                    </button>
                </div>
            `;
            cardsDeck.appendChild(card);
        });
        
        timelineGroup.appendChild(cardsDeck);
        container.appendChild(timelineGroup);
        groupIndex++;
    }
}

// Icon Helper for Update Types
function getIconForType(type) {
    switch (type.toLowerCase()) {
        case 'feature': return 'fa-solid fa-circle-plus';
        case 'change': return 'fa-solid fa-clock-rotate-left';
        case 'breaking': return 'fa-solid fa-triangle-exclamation';
        case 'issue': return 'fa-solid fa-bug';
        case 'announcement': return 'fa-solid fa-bullhorn';
        default: return 'fa-solid fa-info-circle';
    }
}

// Bookmark Toggle Logic
window.toggleBookmark = function(updateId) {
    const index = state.bookmarks.indexOf(updateId);
    let isAdded = false;
    
    if (index === -1) {
        state.bookmarks.push(updateId);
        isAdded = true;
        showToast('Update bookmarked!', 'success');
    } else {
        state.bookmarks.splice(index, 1);
        showToast('Bookmark removed.', 'info');
    }
    
    // Save to LocalStorage
    localStorage.setItem('bq_bookmarks', JSON.stringify(state.bookmarks));
    
    // Update active class on card icon in DOM
    const card = document.querySelector(`.update-card[data-id="${updateId}"]`);
    if (card) {
        const btn = card.querySelector('.bookmark-btn');
        const icon = btn.querySelector('i');
        
        if (isAdded) {
            btn.classList.add('active');
            icon.className = 'fa-solid fa-star';
        } else {
            btn.classList.remove('active');
            icon.className = 'fa-regular fa-star';
        }
    }
};

// Compose Twitter/X Share
let activeUpdateForShare = null;

window.openShareModal = function(updateId) {
    const update = state.parsedUpdates.find(u => u.id === updateId);
    if (!update) return;
    
    activeUpdateForShare = update;
    
    // Set preview snippet in modal
    elements.modalUpdateContent.textContent = update.contentText;
    
    // Preconstruct tweet text
    // "BigQuery Release [Date] - [Type]: [Text] [link]"
    // Twitter handles t.co shortening for URLs (approx 23 chars). Let's save room.
    const url = update.url;
    const dateText = update.date;
    const typeLabel = update.type.toUpperCase();
    
    const prefix = `BigQuery Release (${dateText}) - [${typeLabel}]: `;
    const suffix = `\n\nRead more: ${url}\n#BigQuery`;
    
    // Max characters allowed for the main text:
    // 280 - prefix.length - 23 (for shortened url) - hashtags/spacing
    // 280 - prefix.length - 23 (URL) - 17 (spacing/hashtags)
    const urlTcoLength = 23;
    const constantPartsLength = prefix.length + urlTcoLength + 16; // 16 for newlines, hashtags
    const maxMainTextLength = Math.max(10, 280 - constantPartsLength);
    
    let mainText = update.contentText;
    if (mainText.length > maxMainTextLength) {
        mainText = mainText.substring(0, maxMainTextLength - 3).trim() + '...';
    }
    
    const initialTweetText = `${prefix}${mainText}\n\nRead docs: ${url}\n#BigQuery #GoogleCloud`;
    
    elements.tweetTextArea.value = initialTweetText;
    updateCharCount();
    
    // Open modal animation
    elements.shareModal.classList.add('open');
    document.body.style.overflow = 'hidden'; // Lock main scroll
};

function closeModal() {
    elements.shareModal.classList.remove('open');
    document.body.style.overflow = ''; // Unlock scroll
    activeUpdateForShare = null;
}

// Real-time character count checks
function updateCharCount() {
    const text = elements.tweetTextArea.value;
    
    // We must count URL as exactly 23 characters for Twitter intent link length estimation
    let urlRegex = /(https?:\/\/[^\s]+)/g;
    let urlMatches = text.match(urlRegex) || [];
    
    // Calculate length by replacing actual URL lengths with 23
    let calculatedLength = text.length;
    urlMatches.forEach(url => {
        calculatedLength = calculatedLength - url.length + 23;
    });
    
    elements.charCount.textContent = calculatedLength;
    
    if (calculatedLength > 280) {
        elements.charCount.className = 'char-count error';
        elements.composerErrorMsg.style.display = 'block';
        elements.postTweetBtn.disabled = true;
    } else if (calculatedLength > 250) {
        elements.charCount.className = 'char-count warning';
        elements.composerErrorMsg.style.display = 'none';
        elements.postTweetBtn.disabled = false;
    } else {
        elements.charCount.className = 'char-count';
        elements.composerErrorMsg.style.display = 'none';
        elements.postTweetBtn.disabled = false;
    }
}

// Add Hashtag chip helper
window.addHashtag = function(tag) {
    const currentText = elements.tweetTextArea.value.trim();
    if (currentText.includes(tag)) {
        showToast(`Hashtag ${tag} is already added!`, 'info');
        return;
    }
    
    elements.tweetTextArea.value = `${currentText} ${tag}`;
    updateCharCount();
    elements.tweetTextArea.focus();
};

// Copy Tweet Content to Clipboard
async function copyTweetText() {
    const text = elements.tweetTextArea.value;
    try {
        await navigator.clipboard.writeText(text);
        showToast('Copied to clipboard!', 'success');
    } catch (err) {
        console.error('Failed to copy text: ', err);
        showToast('Failed to copy text. Please copy manually.', 'error');
    }
}

// Open X (Twitter) Composer
function postTweetToX() {
    const text = elements.tweetTextArea.value;
    
    // Validate length again
    let urlRegex = /(https?:\/\/[^\s]+)/g;
    let urlMatches = text.match(urlRegex) || [];
    let calculatedLength = text.length;
    urlMatches.forEach(url => {
        calculatedLength = calculatedLength - url.length + 23;
    });
    
    if (calculatedLength > 280) {
        showToast('Post content is too long for X / Twitter!', 'error');
        return;
    }
    
    const tweetUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(tweetUrl, '_blank', 'width=550,height=420,toolbar=0,status=0');
    closeModal();
}

// Toast notification helper
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let iconClass = 'fa-solid fa-circle-info';
    if (type === 'success') iconClass = 'fa-solid fa-circle-check';
    if (type === 'error') iconClass = 'fa-solid fa-circle-exclamation';
    
    toast.innerHTML = `
        <i class="${iconClass}"></i>
        <span>${message}</span>
    `;
    
    elements.toastContainer.appendChild(toast);
    
    // Fade out and remove after 4 seconds
    setTimeout(() => {
        toast.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        setTimeout(() => {
            toast.remove();
        }, 500);
    }, 3500);
}
