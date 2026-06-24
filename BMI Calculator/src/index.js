// Get all the elements
var age = document.getElementById('age');
var height = document.getElementById('height');
var weight = document.getElementById('weight');
var button = document.getElementById('btn');
var resultTitle = document.querySelector('h2');
var resultText = document.querySelector('p');

// When button is clicked, calculate BMI
button.addEventListener('click', function() {

    var ageValue = age.value;
    var heightValue = height.value;
    var weightValue = weight.value;
      
    // Check if all fields are filled
    if (ageValue == '' || heightValue == '' || weightValue == '') {
        alert('Please fill all fields');
        return;
    }
    
    // Calculate BMI
    var heightInCentimeters = heightValue / 100;
    var bmi = weightValue / (heightInCentimeters * heightInCentimeters);
    
    // Determine category based on BMI
    var category = '';
    
    if (bmi < 18.5) {
        category = 'Underweight';
    } else if (bmi >= 18.5 && bmi < 25) {
        category = 'Normal';
    } else if (bmi >= 25 && bmi < 30) {
        category = 'Overweight';
    } else {
        category = 'Obese';
    }
    
    // Show the results
    resultTitle.textContent = category;
    resultText.textContent = 'BMI: ' + bmi.toFixed(2);
});

