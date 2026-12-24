"use client";

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import SearchForm from './SearchForm'
import NavItems from './NavItems'
import MobileNavbar from './MobileNavbar'
import SearchButton from './SearchButton'

interface Props {
    shopName: string;
    logo: string;
}

const NavBar = ({ shopName, logo }: Props) => {

    const [showSearchForm, setShowSearchForm] = useState(false);

    const handleSearch = () => {
        setShowSearchForm((curr) => !curr);
    };
    return (
        <nav className="bg-[whitesmoke] sticky top-0 z-20 w-full py-4">
            <div className="flex justify-between items-center main-max-width mx-auto padding-x ">
                <Link href="/">
                    {logo ? (
                        <Image src={logo} alt={shopName} width={160} height={40} unoptimized className="h-10 w-auto" />
                    ) : (
                        <span className='text-2xl font-extrabold text-gray-900'>{shopName}</span>
                    )}
                </Link>
                <div className='max-lg:hidden'>
                    <SearchForm />
                </div>
                <div className="max-lg:block hidden">
                    <SearchButton
                        handleSearch={handleSearch}
                        showSearchForm={showSearchForm}
                    />
                </div>
                <div className='max-md:hidden'>
                    <NavItems />
                </div>
                <div className="max-md:block hidden">
                    <MobileNavbar shopName={shopName} />
                </div>
            </div>
            {showSearchForm && (
                <div className="w-[300px] mx-auto mt-4 max-lg:block hidden">
                    <SearchForm />
                </div>
            )}
        </nav>
    )
}

export default NavBar