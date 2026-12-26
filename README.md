# StickyBoard – Notes App (HTML, CSS, JavaScript, LocalStorage)

npm ની જરૂર નથી. `index.html` ને browser માં ખોલો (double-click, અથવા PowerShell માં `start index.html`).

## Features
- **Create**: "New note" અથવા `N` દબાવો
- **Edit**: note પર click કરો. લખો તેમ આપોઆપ save થાય ("Saved" દેખાય)
- **Delete**: 🗑 દબાવો, 5 seconds માં **Undo** કરી શકાય
- **Search**: title અને લખાણમાં શોધે, મળેલા શબ્દો highlight થાય (`Ctrl + K`)
- **Save**: બધું `localStorage` માં, tab બંધ કરો કે browser restart કરો તો પણ notes રહે
- 6 રંગો, રંગ પ્રમાણે filter, 📌 pin (ઉપર રહે), sort (last edited, newest, oldest, A–Z), grid / list view
- Word count, "edited 5 min ago", note text copy
- **Export / Import**: બધી notes ની `.json` backup file
- બે tabs માં ખુલ્લું હોય તો બંને sync રહે

ધ્યાન રાખો: notes આ browser માં જ save થાય છે. બીજા computer પર લઈ જવા માટે Export / Import વાપરો.
