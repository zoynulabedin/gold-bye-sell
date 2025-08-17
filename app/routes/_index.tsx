import { Link } from "react-router-dom";
import { Shield, Zap, Users, TrendingUp, Star, CheckCircle, ArrowRight, Globe, Lock, Award, Clock } from "lucide-react";
import GoldPrices from "~/components/GoldPrices";

export default function Index() {
  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="absolute top-0 w-full z-50 bg-white/95 backdrop-blur-sm shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <h1 className="text-2xl font-bold bg-gradient-to-r from-yellow-600 to-amber-600 bg-clip-text text-transparent">
                  ✨ GoldMarket Qatar
                </h1>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <Link
                to="/products"
                className="text-gray-700 hover:text-yellow-600 px-3 py-2 rounded-md text-sm font-medium transition-colors"
              >
                Browse Gold
              </Link>
              <Link
                to="/auth/login"
                className="text-gray-700 hover:text-yellow-600 px-3 py-2 rounded-md text-sm font-medium transition-colors"
              >
                Login
              </Link>
              <Link
                to="/auth/register"
                className="bg-gradient-to-r from-yellow-600 to-amber-600 hover:from-yellow-700 hover:to-amber-700 text-white px-6 py-2 rounded-full text-sm font-medium transition-all duration-300 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
              >
                Get Started
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main>
        <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
          {/* Background with gradient */}
          <div className="absolute inset-0 bg-gradient-to-br from-yellow-50 via-amber-50 to-orange-50">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-yellow-100/20 to-transparent opacity-30"></div>
          </div>
          
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-32">
            <div className="text-center">
              {/* Badge */}
              <div className="inline-flex items-center px-4 py-2 rounded-full bg-yellow-100 text-yellow-800 text-sm font-medium mb-8">
                <Award className="w-4 h-4 mr-2" />
                Qatar's #1 Trusted Gold Marketplace
              </div>
              
              {/* Main Heading */}
              <h1 className="text-5xl md:text-7xl font-bold text-gray-900 mb-6 leading-tight">
                <span className="block">Trade Gold with</span>
                <span className="block bg-gradient-to-r from-yellow-600 via-amber-600 to-orange-600 bg-clip-text text-transparent">
                  Complete Confidence
                </span>
              </h1>
              
              {/* Subtitle */}
              <p className="text-xl md:text-2xl text-gray-600 mb-8 max-w-4xl mx-auto leading-relaxed">
                Join Qatar's premier gold marketplace where buyers and sellers connect securely. 
                Experience transparent pricing, verified sellers, and seamless transactions.
              </p>
              
              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12">
                <Link
                   to="/auth/register"
                   className="group bg-gradient-to-r from-yellow-600 to-amber-600 hover:from-yellow-700 hover:to-amber-700 text-white px-8 py-4 rounded-full text-lg font-semibold transition-all duration-300 shadow-xl hover:shadow-2xl transform hover:-translate-y-1 flex items-center"
                 >
                   Start Trading
                   <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                 </Link>
                 <Link
                   to="/products"
                   className="bg-white hover:bg-gray-50 text-gray-900 px-8 py-4 rounded-full text-lg font-semibold transition-all duration-300 shadow-lg hover:shadow-xl border border-gray-200 flex items-center"
                 >
                   Browse Gold
                   <Globe className="ml-2 w-5 h-5" />
                 </Link>
               </div>
               
               {/* Trust Indicators */}
               <div className="flex flex-wrap justify-center items-center gap-8 text-sm text-gray-600">
                 <div className="flex items-center">
                   <Shield className="w-5 h-5 text-green-600 mr-2" />
                   Secure Escrow
                 </div>
                 <div className="flex items-center">
                   <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                   Verified Sellers
                 </div>
                 <div className="flex items-center">
                   <Lock className="w-5 h-5 text-green-600 mr-2" />
                   KYC Protected
                 </div>
                 <div className="flex items-center">
                   <Clock className="w-5 h-5 text-green-600 mr-2" />
                   24/7 Support
                 </div>
               </div>
             </div>
           </div>
         </section>

         {/* Live Gold Prices Section */}
         <section className="py-20 bg-white">
           <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
             <div className="text-center mb-16">
               <h2 className="text-4xl font-bold text-gray-900 mb-4">
                 Live Gold Prices
               </h2>
               <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                 Stay updated with real-time gold prices across multiple currencies
               </p>
             </div>
             <div className="bg-gradient-to-r from-yellow-50 to-amber-50 rounded-3xl p-8 shadow-xl">
               <GoldPrices unit="gram" compact={false} />
             </div>
           </div>
         </section>

         {/* Features Section */}
         <section className="py-20 bg-gray-50">
           <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
             <div className="text-center mb-16">
               <h2 className="text-4xl font-bold text-gray-900 mb-4">
                 Why Choose GoldMarket Qatar?
               </h2>
               <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                 Experience the most secure and efficient way to trade gold in Qatar
               </p>
             </div>
             
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
               <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-shadow duration-300">
                 <div className="bg-gradient-to-r from-yellow-100 to-amber-100 w-16 h-16 rounded-2xl flex items-center justify-center mb-6">
                   <Shield className="w-8 h-8 text-yellow-600" />
                 </div>
                 <h3 className="text-xl font-semibold text-gray-900 mb-4">Secure Escrow</h3>
                 <p className="text-gray-600">
                   Your funds are protected with our secure escrow system until transaction completion.
                 </p>
               </div>
               
               <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-shadow duration-300">
                 <div className="bg-gradient-to-r from-green-100 to-emerald-100 w-16 h-16 rounded-2xl flex items-center justify-center mb-6">
                   <Users className="w-8 h-8 text-green-600" />
                 </div>
                 <h3 className="text-xl font-semibold text-gray-900 mb-4">Verified Sellers</h3>
                 <p className="text-gray-600">
                   All sellers undergo strict KYC verification to ensure authenticity and trust.
                 </p>
               </div>
               
               <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-shadow duration-300">
                 <div className="bg-gradient-to-r from-blue-100 to-cyan-100 w-16 h-16 rounded-2xl flex items-center justify-center mb-6">
                   <TrendingUp className="w-8 h-8 text-blue-600" />
                 </div>
                 <h3 className="text-xl font-semibold text-gray-900 mb-4">Live Pricing</h3>
                 <p className="text-gray-600">
                   Real-time gold prices updated every minute for transparent and fair trading.
                 </p>
               </div>
               
               <div className="bg-white rounded-2xl p-8 shadow-lg hover:shadow-xl transition-shadow duration-300">
                 <div className="bg-gradient-to-r from-purple-100 to-pink-100 w-16 h-16 rounded-2xl flex items-center justify-center mb-6">
                   <Zap className="w-8 h-8 text-purple-600" />
                 </div>
                 <h3 className="text-xl font-semibold text-gray-900 mb-4">Instant Chat</h3>
                 <p className="text-gray-600">
                   Communicate directly with sellers through our secure messaging system.
                 </p>
               </div>
             </div>
           </div>
         </section>

         {/* Stats Section */}
         <section className="py-20 bg-gradient-to-r from-yellow-600 to-amber-600">
           <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
             <div className="grid grid-cols-1 md:grid-cols-4 gap-8 text-center text-white">
               <div>
                 <div className="text-4xl font-bold mb-2">10,000+</div>
                 <div className="text-xl opacity-90">Happy Customers</div>
               </div>
               <div>
                 <div className="text-4xl font-bold mb-2">500+</div>
                 <div className="text-xl opacity-90">Verified Sellers</div>
               </div>
               <div>
                 <div className="text-4xl font-bold mb-2">₹50M+</div>
                 <div className="text-xl opacity-90">Gold Traded</div>
               </div>
               <div>
                 <div className="text-4xl font-bold mb-2">99.9%</div>
                 <div className="text-xl opacity-90">Success Rate</div>
               </div>
             </div>
           </div>
         </section>

         {/* Testimonials Section */}
         <section className="py-20 bg-white">
           <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
             <div className="text-center mb-16">
               <h2 className="text-4xl font-bold text-gray-900 mb-4">
                 What Our Customers Say
               </h2>
               <p className="text-xl text-gray-600 max-w-3xl mx-auto">
                 Join thousands of satisfied customers who trust us with their gold trading
               </p>
             </div>
             
             <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
               <div className="bg-gray-50 rounded-2xl p-8">
                 <div className="flex items-center mb-4">
                   {[...Array(5)].map((_, i) => (
                     <Star key={i} className="w-5 h-5 text-yellow-400 fill-current" />
                   ))}
                 </div>
                 <p className="text-gray-700 mb-6">
                   "Excellent platform for gold trading. The escrow system gives me complete confidence in every transaction."
                 </p>
                 <div className="flex items-center">
                   <div className="w-12 h-12 bg-gradient-to-r from-yellow-400 to-amber-400 rounded-full flex items-center justify-center text-white font-semibold mr-4">
                     A
                   </div>
                   <div>
                     <div className="font-semibold text-gray-900">Ahmed Al-Rashid</div>
                     <div className="text-gray-600">Gold Investor</div>
                   </div>
                 </div>
               </div>
               
               <div className="bg-gray-50 rounded-2xl p-8">
                 <div className="flex items-center mb-4">
                   {[...Array(5)].map((_, i) => (
                     <Star key={i} className="w-5 h-5 text-yellow-400 fill-current" />
                   ))}
                 </div>
                 <p className="text-gray-700 mb-6">
                   "As a seller, I appreciate the KYC verification process. It ensures I'm dealing with genuine buyers."
                 </p>
                 <div className="flex items-center">
                   <div className="w-12 h-12 bg-gradient-to-r from-green-400 to-emerald-400 rounded-full flex items-center justify-center text-white font-semibold mr-4">
                     S
                   </div>
                   <div>
                     <div className="font-semibold text-gray-900">Sarah Mohammed</div>
                     <div className="text-gray-600">Gold Seller</div>
                   </div>
                 </div>
               </div>
               
               <div className="bg-gray-50 rounded-2xl p-8">
                 <div className="flex items-center mb-4">
                   {[...Array(5)].map((_, i) => (
                     <Star key={i} className="w-5 h-5 text-yellow-400 fill-current" />
                   ))}
                 </div>
                 <p className="text-gray-700 mb-6">
                   "The live pricing feature is fantastic. I always know I'm getting the best market rates."
                 </p>
                 <div className="flex items-center">
                   <div className="w-12 h-12 bg-gradient-to-r from-blue-400 to-cyan-400 rounded-full flex items-center justify-center text-white font-semibold mr-4">
                     M
                   </div>
                   <div>
                     <div className="font-semibold text-gray-900">Mohammed Hassan</div>
                     <div className="text-gray-600">Regular Trader</div>
                   </div>
                 </div>
               </div>
             </div>
           </div>
         </section>

         {/* CTA Section */}
         <section className="py-20 bg-gradient-to-br from-gray-900 to-gray-800">
           <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
             <h2 className="text-4xl font-bold text-white mb-6">
               Ready to Start Trading Gold?
             </h2>
             <p className="text-xl text-gray-300 mb-8">
               Join Qatar's most trusted gold marketplace today and experience secure, transparent trading.
             </p>
             <div className="flex flex-col sm:flex-row gap-4 justify-center">
               <Link
                 to="/auth/register"
                 className="bg-gradient-to-r from-yellow-600 to-amber-600 hover:from-yellow-700 hover:to-amber-700 text-white px-8 py-4 rounded-full text-lg font-semibold transition-all duration-300 shadow-xl hover:shadow-2xl transform hover:-translate-y-1"
               >
                 Create Account
               </Link>
               <Link
                 to="/products"
                 className="bg-white hover:bg-gray-100 text-gray-900 px-8 py-4 rounded-full text-lg font-semibold transition-all duration-300 shadow-lg hover:shadow-xl"
               >
                 Browse Gold
               </Link>
             </div>
           </div>
         </section>
       </main>

       {/* Footer */}
       <footer className="bg-gray-900 text-white py-12">
         <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
           <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
             <div>
               <h3 className="text-2xl font-bold bg-gradient-to-r from-yellow-400 to-amber-400 bg-clip-text text-transparent mb-4">
                 ✨ GoldMarket Qatar
               </h3>
               <p className="text-gray-400">
                 Qatar's premier gold marketplace for secure and transparent trading.
               </p>
             </div>
             <div>
               <h4 className="text-lg font-semibold mb-4">Platform</h4>
               <ul className="space-y-2 text-gray-400">
                 <li><Link to="/products" className="hover:text-white transition-colors">Browse Gold</Link></li>
                 <li><Link to="/auth/register" className="hover:text-white transition-colors">Sell Gold</Link></li>
                 <li><Link to="/dashboard" className="hover:text-white transition-colors">Dashboard</Link></li>
               </ul>
             </div>
             <div>
               <h4 className="text-lg font-semibold mb-4">Support</h4>
               <ul className="space-y-2 text-gray-400">
                 <li><a href="#" className="hover:text-white transition-colors">Help Center</a></li>
                 <li><a href="#" className="hover:text-white transition-colors">Contact Us</a></li>
                 <li><a href="#" className="hover:text-white transition-colors">Security</a></li>
               </ul>
             </div>
             <div>
               <h4 className="text-lg font-semibold mb-4">Legal</h4>
               <ul className="space-y-2 text-gray-400">
                 <li><a href="#" className="hover:text-white transition-colors">Privacy Policy</a></li>
                 <li><a href="#" className="hover:text-white transition-colors">Terms of Service</a></li>
                 <li><a href="#" className="hover:text-white transition-colors">Compliance</a></li>
               </ul>
             </div>
           </div>
           <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-400">
             <p>&copy; 2024 GoldMarket Qatar. All rights reserved.</p>
           </div>
         </div>
       </footer>
     </div>
   );
 }