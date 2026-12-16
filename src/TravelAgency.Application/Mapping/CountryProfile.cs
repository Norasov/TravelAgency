using AutoMapper;
using TravelAgency.Application.Features.Countries;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Mapping;

public class CountryProfile : Profile
{
    public CountryProfile()
    {
        CreateMap<CreateCountryDto, Country>(MemberList.Source);
        CreateMap<UpdateCountryDto, Country>(MemberList.Source);
        CreateMap<Country, CountryListItemDto>();
        CreateMap<Country, CountryDto>()
            .ForMember(d => d.DestinationsCount, o => o.MapFrom(s => s.Destinations.Count));
    }
}
