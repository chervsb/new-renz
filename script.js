const supabaseUrl = 'https://sacombaubadamrzmwzcn.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNhY29tYmF1YmFkYW1yem13emNuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUzMDAwNjksImV4cCI6MjA4MDg3NjA2OX0.TRIsBlZZJSX3G6AAMt0x9Qhe6EI8Lsjw8Q57yRzGMoQ';

const supabaseClient = supabase.createClient(supabaseUrl, supabaseKey);

async function fetchActiveButtonsAndManageSections() {
  // First check if user is signed in
  const {
    data: { user },
  } = await supabaseClient.auth.getUser();

  const signedIn = !!user;

  // Fetch all buttons ordered by id
  const { data, error } = await supabaseClient
    .from('buttons')
    .select('*')
    .order('id', { ascending: true });

  if (error) {
    console.error('Error fetching buttons:', error);
    return;
  }

  // Show buttons per user auth and button_active status
  const navbar = document.getElementById('navbar');
  navbar.innerHTML = '';

  // For sections: map button names to section IDs (lowercase assumed)
  const sectionMap = {
    Home: 'home',
    About: 'about',
    Projects: 'projects',
    Contacts: 'contacts',
    // add other mappings if needed
  };

  // Hide all sections first, will unhide relevant ones
  Object.values(sectionMap).forEach(sectionId => {
    const section = document.getElementById(sectionId);
    if (section) section.style.display = 'none';
  });

  // Filter buttons based on user status:
  // If signed-in, include all buttons, no filtering by button_active
  // Otherwise, only include buttons with button_active true
  const buttonsToShow = signedIn
    ? data
    : data.filter(button => button.button_active === true || button.button_active === 'true' || button.button_active === 1);

  // Populate navbar and show/hide sections accordingly
  buttonsToShow.forEach(({ button_name, navigate_to, button_active }) => {
    // Create nav link
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = navigate_to;
    a.textContent = button_name;
    li.appendChild(a);
    navbar.appendChild(li);

    // Show related section if exists
    const sectionId = sectionMap[button_name];
    if (sectionId) {
      const section = document.getElementById(sectionId);
      if (section) {
        // For signed-in user, always show section
        // For anon, show only if button_active true
        if (signedIn || button_active === true || button_active === 'true' || button_active === 1) {
          section.style.display = '';
        } else {
          section.style.display = 'none';
        }
      }
    }
  });
}

window.addEventListener('DOMContentLoaded', fetchActiveButtonsAndManageSections);
