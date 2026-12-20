using AutoMapper;
using TravelAgency.Application.Features.Countries;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Mapping;

public class CountryProfile : Profile
{
    public CountryProfile()
    {
        // Параметр проекции en (ФТ-14.2).
        var en = false;
        var tg = false;

        CreateMap<CreateCountryDto, Country>(MemberList.Source);
        CreateMap<UpdateCountryDto, Country>(MemberList.Source);
        CreateMap<Country, CountryListItemDto>()
            .ForMember(d => d.Name, o => o.MapFrom(s => tg && s.NameTg != null ? s.NameTg : en && s.NameEn != null ? s.NameEn : s.Name));
        CreateMap<Country, CountryDto>()
            .ForMember(d => d.Name, o => o.MapFrom(s => tg && s.NameTg != null ? s.NameTg : en && s.NameEn != null ? s.NameEn : s.Name))
            .ForMember(d => d.DestinationsCount, o => o.MapFrom(s => s.Destinations.Count));
    }
}
