import React from 'react'
import OrderContainer from './OrderContainer'

const PurchasedOrder = () => {
  return (
    <div className="main-max-width mx-auto padding-x">
      <h1 className="font-semibold text-2xl text-gray-800 my-6 text-center">
        Purchased Orders
      </h1>

      <OrderContainer />
    </div>
  )
}

export default PurchasedOrder