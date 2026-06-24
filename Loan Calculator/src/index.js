function calculateLoan() {
      // Get input values
      const loanAmount = parseFloat(document.getElementById('loanAmount').value);
      const annualInterest = parseFloat(document.getElementById('interestRate').value);
      const loanYears = parseFloat(document.getElementById('loanYears').value);

      // Validate inputs - check for empty, NaN, or negative values
      if (isNaN(loanAmount) || isNaN(annualInterest) || isNaN(loanYears)) {
        alert('Please fill in all loan fields with valid numbers');
        return;
      }
      
      // Calculate monthly interest rate
      const monthlyInterest = annualInterest / 100 / 12;
      
      // Calculate number of payments
      const numberOfPayments = loanYears * 12;

      // Calculate monthly payment using formula
      let monthlyPayment;
      
      if (monthlyInterest === 0) {
        monthlyPayment = loanAmount / numberOfPayments;
      } else {
        const x = Math.pow(1 + monthlyInterest, numberOfPayments);
        monthlyPayment = (loanAmount * monthlyInterest * x) / (x - 1);
      }

      // Calculate total payment and interest
      const totalPayment = monthlyPayment * numberOfPayments;
      const totalInterest = totalPayment - loanAmount;

      // Display results
      document.getElementById('monthlyPayment').textContent = '$ ' + monthlyPayment.toFixed(2);
      document.getElementById('totalPayment').textContent = '$ ' + totalPayment.toFixed(2);
      document.getElementById('totalInterest').textContent = '$ ' + totalInterest.toFixed(2);
    }

    // Optional: Calculate on Enter key press
    document.addEventListener('keypress', function(event) {
      if (event.key === 'Enter') {
        calculateLoan();
      }
    });