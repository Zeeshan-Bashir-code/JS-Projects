const bitcoinPrice = document.getElementById("bitcoinPrice");
const ethereumPrice = document.getElementById("ethereumPrice"); 
const dogecoinPrice = document.getElementById("dogecoinPrice");

const realTimePrice = async () => {
  const url ="https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,dogecoin&vs_currencies=usd";

  try {
    const response = await fetch(url);
    const data = await response.json();

    console.log(data);

    bitcoinPrice.textContent = `$${data.bitcoin.usd}`;
    ethereumPrice.textContent = `$${data.ethereum.usd}`;
    dogecoinPrice.textContent = `$${data.dogecoin.usd}`;

  } catch (error) {
    console.error("Error fetching crypto prices:", error);
  }
};

realTimePrice();



