document.addEventListener('DOMContentLoaded', () => {
    const catalogFilters = document.querySelectorAll('.catalog-filters a');
    const sortSelect = document.getElementById('catalogSort');
    const catalogGrid = document.querySelector('.catalog-grid');
    const productCards = Array.from(document.querySelectorAll('.wb-card'));

    // --- INIT: Parse URL Parameters for Category Filtering ---
    const urlParams = new URLSearchParams(window.location.search);
    const initialCategory = urlParams.get('category') || 'all';

    // Apply the initial filter immediately
    applyFilter(initialCategory);

    // Update active UI link on load
    catalogFilters.forEach(link => {
        if (link.dataset.filter === initialCategory) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });

    // --- EVENT: Filter Link Clicks ---
    catalogFilters.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();

            // 1. Update active styling
            catalogFilters.forEach(l => l.classList.remove('active'));
            link.classList.add('active');

            // 2. Get chosen filter
            const chosenFilter = link.dataset.filter;

            // 3. Apply the filter visually
            applyFilter(chosenFilter);

            // 4. Update the URL silently (so the user can copy it or hit back)
            if (chosenFilter === 'all') {
                // Remove parameter entirely if 'all'
                const newUrl = window.location.pathname;
                window.history.pushState({ path: newUrl }, '', newUrl);
            } else {
                const newUrl = `${window.location.pathname}?category=${chosenFilter}`;
                window.history.pushState({ path: newUrl }, '', newUrl);
            }

            // Re-apply sorting for the visible items
            sortItems(currentSortOrder);
        });
    });

    // --- EVENT: Custom Dropdown Sort ---
    const customDropdown = document.getElementById('catalogSortDropdown');
    const customDropdownOptions = document.querySelectorAll('.custom-dropdown-option');
    const sortSelectedText = document.getElementById('sortSelectedText');
    let currentSortOrder = 'default';

    if (customDropdown) {
        // Toggle dropdown open/close
        customDropdown.addEventListener('click', (e) => {
            customDropdown.classList.toggle('active');
        });

        // Close dropdown when clicking outside
        document.addEventListener('click', (e) => {
            if (!customDropdown.contains(e.target)) {
                customDropdown.classList.remove('active');
            }
        });

        // Handle option selection
        customDropdownOptions.forEach(option => {
            option.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent toggling the dropdown again

                // Update active class
                customDropdownOptions.forEach(opt => opt.classList.remove('selected'));
                option.classList.add('selected');

                // Update text
                sortSelectedText.textContent = option.textContent;

                // Close dropdown
                customDropdown.classList.remove('active');

                // Trigger sort
                currentSortOrder = option.dataset.value;
                sortItems(currentSortOrder);
            });
        });
    }

    /**
     * Shows or hides items based on the category filter
     */
    function applyFilter(category) {
        productCards.forEach(card => {
            const cardCategory = card.dataset.category;

            if (category === 'all' || cardCategory === category) {
                card.style.display = 'flex'; // Restore original CSS flex layout
            } else {
                card.style.display = 'none';
            }
        });
    }

    /**
     * Sorts the DOM elements in memory and re-appends them to the grid
     */
    function sortItems(sortOrder) {
        if (sortOrder === 'default') return; // Do nothing if default

        // We only care about sorting what's currently there, but doing it on the whole array is safe too.
        // It's usually better to sort the master array then re-append.

        productCards.sort((a, b) => {
            const priceA = parseInt(a.dataset.price) || 0;
            const priceB = parseInt(b.dataset.price) || 0;

            const titleA = a.querySelector('.wb-card__title').textContent.trim();
            const titleB = b.querySelector('.wb-card__title').textContent.trim();

            if (sortOrder === 'price-asc') {
                return priceA - priceB;
            } else if (sortOrder === 'price-desc') {
                return priceB - priceA;
            } else if (sortOrder === 'alpha') {
                return titleA.localeCompare(titleB);
            }
            return 0;
        });

        // Re-append to DOM in order. AppendChild moves existing elements, doesn't duplicate them.
        productCards.forEach(card => catalogGrid.appendChild(card));
    }
});
