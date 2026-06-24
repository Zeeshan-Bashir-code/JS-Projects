const quoteElement = document.getElementById('quote');
const authorElement = document.getElementById('author');

async function getQuote() {
  quoteElement.textContent = 'Loading...';
  authorElement.textContent = '';

  const apis = [
    {
      url: 'https://zenquotes.io/api/random',
      parseQuote: (data) => data[0].q,
      parseAuthor: (data) => data[0].a
    },
    {
      url: 'https://api.quotable.io/random',
      parseQuote: (data) => data.content,
      parseAuthor: (data) => data.author
    },  
    {
      url: 'https://dummyjson.com/quotes/random',
      parseQuote: (data) => data.quote,
      parseAuthor: (data) => data.author
    }
  ];

  for (let i = 0; i < apis.length; i++) {
    try {
      const response = await fetch(apis[i].url);
      
      if (!response.ok) {
        throw new Error('Network response was not ok');
      }

      const data = await response.json();

      quoteElement.textContent = apis[i].parseQuote(data);
      authorElement.textContent = `- ${apis[i].parseAuthor(data)}`;
      return; 
      
    } catch (error) {
      console.error(`API ${i + 1} failed:`, error);
      
      if (i === apis.length - 1) {
        quoteElement.textContent = 'Failed to load quote. Please try again.';
        authorElement.textContent = '';
      }
    }
  }
}

window.onload = getQuote;
